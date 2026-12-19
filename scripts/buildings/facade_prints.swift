// Local macOS Vision embeddings. Process one house at a time so a sheet
// never mixes its neighbours into a classification or validation fold.
import Foundation
import ImageIO
import Vision

func embed(_ sheet: URL) throws {
    let output = sheet.deletingPathExtension().appendingPathExtension("f32")
    if FileManager.default.fileExists(atPath: output.path) { return }
    guard let source = CGImageSourceCreateWithURL(sheet as CFURL, nil),
          let image = CGImageSourceCreateImageAtIndex(source, 0, nil),
          image.width == 640, image.height % 96 == 0 else {
        throw CocoaError(.fileReadCorruptFile)
    }
    var vectors = Data()
    for y in stride(from: 0, to: image.height, by: 96) {
        try autoreleasepool {
            // Keep all four elevations. Opposite walls occupy opposite rows.
            let canvas = CGContext(data: nil, width: 320, height: 320,
                                   bitsPerComponent: 8, bytesPerRow: 0,
                                   space: CGColorSpaceCreateDeviceRGB(),
                                   bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
            canvas.setFillColor(gray: 0.4, alpha: 1)
            canvas.fill(CGRect(x: 0, y: 0, width: 320, height: 320))
            for i in 0..<4 {
                let tile = image.cropping(to: CGRect(x: i * 160, y: y, width: 160, height: 96))!
                canvas.draw(tile, in: CGRect(x: (i % 2) * 160, y: 64 + (i / 2) * 96, width: 160, height: 96))
            }
            let request = VNGenerateImageFeaturePrintRequest()
            request.revision = VNGenerateImageFeaturePrintRequestRevision2
            try VNImageRequestHandler(cgImage: canvas.makeImage()!).perform([request])
            guard let result = request.results?.first as? VNFeaturePrintObservation,
                  result.elementType == .float, result.elementCount == 768 else {
                throw CocoaError(.fileReadUnknown)
            }
            vectors.append(result.data)
        }
    }
    try vectors.write(to: output, options: .atomic)
}

for path in CommandLine.arguments.dropFirst() {
    do {
        try embed(URL(fileURLWithPath: path))
    } catch {
        fputs("\(path): \(error)\n", stderr)
        exit(1)
    }
}
