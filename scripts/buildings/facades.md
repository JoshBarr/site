# Wellington façade classification trial

The building tile build reads the checked-in tower measurements and two optional files from `.cache/facades`. Survey records always take precedence over `roof_styles.json`. Only the finest tiles use `openings.json`. With neither optional file present the asset build still uses the survey, residential roof rules and tower patterns. No imagery or detector weights are shipped to the scene.

## Shop verandas and street walls

The [building bake](build_tiles.mjs) checks the welded WCC meshes in all five wards for [projecting slabs](awnings.mjs). It casts upwards from nearly horizontal undersides and looks for a top surface 4 cm to 1.2 m higher. A street canopy needs at least 3 m² of qualifying projected area with 1.6–6.5 m clearance above the local DEM. A qualifying triangle also brings in neighbouring underside triangles that share an edge and differ by less than 15 cm in mean elevation. This avoids partial walls when one triangle sits over a noisy ground sample. The OSM street index allows 6 m beyond the estimated carriageway on residential streets and 14 m elsewhere. Without a street cache the geometry and height tests run alone. Low balconies can qualify. A single surface without a matching underside can escape detection.

The bake removes the slab from the roof before generating the walls. It pins roof corners above the attachment and clips wall runs to the underside where they cross the footpath. Downward walls along the underside boundary supply the recessed shopfront and posts. A short return needs evidence of a continuing wall below. The slab, narrow supports and shallow parapets use blank faces. All parts share the building’s terrain offset, tile and material.

Many council houses have a closed ceiling just under the roof, which looks like a slab over the whole building. Taking it off left the roof with no walls. So [open_roof.mjs](open_roof.mjs) floods in from outside each finished near mesh, at ground level, and measures how much roof is open underneath. Where the council's model is closed and ours isn't, or ours has lost its posts, the bake uses the council's own shell. A roof that's open in both is a real canopy. Gaps in the walls under about 1.5 m are ignored. Away from streets, any building with a slab takes the council's shell if it's no more open, so carports, sails and parasols stand on their modelled posts. Measured towers fall back to walls straight down from the roof's edge, which keeps their window patterns. Three buildings are listed by hand because a wall is missing from the model or wrongly judged to be inside.

Run `npm run audit:walls` to list what's still open or was restored. It takes about two minutes, writes `.cache/wall-audit/walls.json` with both meshes for each building, and doesn't touch the installed tiles.

For buildings with a street canopy, levels 6 and 7 use the same simplified roof outline and street slab. Level 7 adds inset eaves on pitched roofs, upper balcony slabs and narrow supports. Level 6 omits those details and bypasses the suburban box and area filters for these buildings. Level 5 keeps the ordinary roof bake. Deck cuts, manually edited models and regional footprint extrusions use the existing generator. The original wall estimate still determines distant lighting.

After rebuilding buildings, refresh `npm run build:assets -- shelters` against the matching Wellington street cache. Run `npm test -- test/scene/buildingVerandas.test.ts` to check the decoded medium and near tiles at Cuba Street, Riddiford Street and Upland Road. The tests check shopfront position, canopy depth and thickness, blank fascia, and the Upland Road parapet, roof and pitched eave.

## Real fronts across Wellington City

Wellington City has the windows, doors, garages and verandahs its own walls show in the WCC wall photos, drawn as geometry on the finest tiles. The [building bake](bake.mjs) [draws them](fronts/draw.mjs) as it publishes, from the readings kept in [openings](fronts/openings/). The [blocks](fronts/blocks.json) are two 200 m circles in Newtown, `newtown-rest` for the remainder of it, and one block for each other suburb. Karori and Tawa are two each, or their photos wouldn't fit in memory. A block is drawn once it has a file in `openings`.

To add a suburb, `suburb.py "Island Bay"` looks up its photo service in the council's catalogue and writes the block. Then run these in order. The openings are hung by where their walls stand, so they survive a building bake:

```sh
PY=.cache/facades/venv/bin/python
export PYTHONPATH=.cache/facades/seg-packages
node scripts/buildings/bake.mjs --plain
node scripts/buildings/fronts/walls.mjs island-bay
$PY scripts/buildings/fronts/photos.py island-bay
$PY scripts/buildings/fronts/sheets.py island-bay
$PY scripts/buildings/fronts/find.py island-bay look
# Have a vision model read the sheets for verandahs and front doors, then take in what it wrote:
$PY scripts/buildings/fronts/sheets.py island-bay porches.txt
$PY scripts/buildings/fronts/find.py island-bay
node scripts/buildings/fronts/place.mjs island-bay
node scripts/buildings/bake.mjs
```

[place.mjs](fronts/place.mjs) matches each wall that was read to the walls there are now by position: up to 80 cm across, facing the same way. So a rebuilt city needs nothing more than the usual bake. Run as a script, it packs what `find.py` found into `openings`, to the centimetre. `--plain` bakes the city without real fronts into `.cache/fronts/plain`, which is what the walls are read from. In the last rebuild 94% of the 516,098 openings found a wall. The rest are on walls that have gone or are now inside something. `renumber.mjs` and `renumber.py`, which did this by vertex number, are no longer needed.

[photos.py](fronts/photos.py) photographs each wall square on at 12 pixels per metre. [finder.py](fronts/finder.py) trains five small networks on [labels.json](fronts/labels.json), a hand reading of 474 street-facing walls in the first block. It starts from ResNet-18 weights: download the file named beside `EYES` to `.cache/fronts/resnet18.pth` first. Training takes about 20 minutes on an M1. [find.py](fronts/find.py) applies them, and `look` runs only the networks, which can go on while the sheets are read. `find.py score` marks the result against [labels-south.json](fronts/labels-south.json), 98 walls of 60 houses in the second block that were read before the networks had seen them. Don't train on those or tune to them. The openings go to `.cache/fronts/<block>/openings.json`.

The networks are poor at verandahs, so a vision model reads the street fronts as well. [sheets.py](fronts/sheets.py) lays them out with metre rulers and turns the replies into `readings-<block>.json`. Claude Sonnet 5.6 read everything outside the first block. In Newtown it read each sheet twice, for all openings and then for verandahs, with eight sheets to a reader. Elsewhere it isn't asked for windows, which added little to what the networks find, and has nine to sixteen sheets to a reader. It read the first thirty or so suburbs for verandahs alone, and from Karaka Bays on for front doors as well. `find.py` puts the readings together. Where both see an opening it takes the networks' edges, and verandahs come from the vision model alone. Without a reading, a verandah is only drawn if there's a wall behind it or a door in it, and most are missed.

The prompt for all openings, less the file names. Only its windows, doors and garages are used:

> Each sheet has many wall photos, each labelled with a yellow number like #25 above its top left. Red ticks along each photo's top and left edges are one metre apart. For every wall list its openings, in metres from that photo's own top left corner: w = window (a group of panes in one frame is one window; separate sashes are separate windows), d = door, g = garage door, v = verandah or porch (a covered recess at the front of a house, usually darker, with posts, a balustrade or a roof edge above; the box covers the whole open part under its roof, down to the floor; not hanging shop awnings, plain shadow or eaves). Skip anything you can't make out. Write one opening a line, exactly `id kind left,top,right,bottom`.

Asked for everything, the model lists the door and windows inside a verandah and leaves the verandah out. So the verandah prompt describes the sheets the same way, then asks for one thing:

> You are looking for one thing only: verandahs and porches. Often there is a front door or a window inside: list the verandah all the same, not the door or window. Not upstairs balconies of flats. Most walls have none.

Asked for front doors as well, but not windows, it finds as many verandahs: 28 against 27 on the 547 street fronts of Karaka Bays. This is the prompt to use, after the same description of the sheets:

> You are looking for two things, and each is listed on its own.
>
> v = verandah or porch. That is a covered recess at the front of a house, usually darker, with posts, a balustrade, or a roof edge above. The box covers the whole open part under its roof, down to the floor or ground. Often there is a front door or a window inside it: list the verandah all the same. Not hanging shop awnings, not plain shadow, not eaves, not upstairs balconies of flats. Most walls have none.
>
> d = front door. That is the door people come in by, at ground level or up some steps, sometimes glazed or with a narrow window beside it. The box is the door alone, about 0.9 m wide and 2.1 m tall, down to its step. Not ranch sliders or other wide glass doors on to a deck, not garage doors, not windows, not plain shadow. Most walls have none you can see.
>
> Where you can make out a door inside a verandah, write both. Never leave out a verandah because you listed its door.

Few front doors show in the photos at all, about one street front in ten, because they're taken from the air and the doors are in porches, behind hedges or round the side. On those Karaka Bays fronts the networks drew 34 doors, about half of them right, and Sonnet 18, nearly all right. Seven or so of Sonnet's were new.

How many of the 29 verandahs in [labels-end.json](fronts/labels-end.json) each found. They're part of `newtown-rest`, read before anything else had seen them. An overlap of 0.3 counts:

| Reader                                            | Found | Right, of those drawn |
| ------------------------------------------------- | ----- | --------------------- |
| Networks                                          | 3     |                       |
| Sonnet, ordinary sheets, asked for everything     | 5     | 5 of 8                |
| Sonnet, ordinary sheets, asked for verandahs only | 12    | 12 of 15              |
| Sonnet, three sheets of the 78 test walls alone   | 20    | 20 of 22              |
| Haiku 5.5, the same three sheets                  | 7     | 7 of 8                |

Expect the third row. In the last two, over a third of the walls on the sheets had a verandah. Three sheets to a reader instead of eight made no difference.

Of the 117 windows and doors in `labels-south.json` the networks cover 100, Haiku 41, Sonnet 101 and the networks and Sonnet together 104. All the labels were read by Claude Opus, not checked on the street, so a Claude model may agree with them more readily than it should.

Windows or garages that overlap by over a quarter are joined into one, and smaller overlaps are split down the middle. A verandah whose floor is over 1.6 m up, above a basement or a bank, keeps the height read off its photo and gets a parapet. Over 4.5 m it's left out as an upstairs balcony. Where one verandah stands above another, or above a garage, only the lower is drawn.

The window file can't name a corner past 65,536, and one central city tile has more vertices than that. There [draw.mjs](fronts/draw.mjs) puts the corners of the walls with windows first.

An estimated opening stays only where leaves or a gap in the photo hide the spot. A wall with a clear photo and no openings is drawn blank. Buildings over 12 m are left off the sheets, apart from walls read by hand: about a fifth of the windows on tall flats are missed, and the gaps show in a regular grid. With nothing read they're [blank](#large-buildings).

The networks learnt from houses. On shops, offices and warehouses they miss shopfronts and long strips of glass, and take some signs for windows. So on a building of over 400 m², a wall over 10 m long where they see less than half the estimated glass counts as unread. So does one with a "verandah" over 3.5 m tall, which is a glazed front. Smaller shops get what was seen, good or bad.

## Public buildings

Libraries, pools, halls, clubs, theatres, museums, churches and government buildings are read a whole side at a time, because their glass runs over many walls and the networks miss most of it. [public.json](fronts/public.json) has 657 of them, heritage buildings and central-city offices and shops included, with their outlines from OpenStreetMap, © OpenStreetMap contributors, ODbL. To read one again, or add another:

```sh
node scripts/buildings/bake.mjs --plain
node scripts/buildings/fronts/walls.mjs public
$PY scripts/buildings/fronts/elevations.py 29
# Add what's on .cache/fronts/public/sides/029-*.png to public-readings.txt, then look at it over the photos:
$PY scripts/buildings/fronts/elevations.py check 29
$PY scripts/buildings/fronts/elevations.py take
node scripts/buildings/fronts/place.mjs public
```

[elevations.py](fronts/elevations.py) draws each side square on with metre rulers, and dims whatever isn't one of the scene's walls. Its header has the format of [public-readings.txt](fronts/public-readings.txt), which covers 1,325 sides of 327 buildings. Claude Opus 5.6 read them, one reader to a couple of dozen buildings at most, and each looked over its boxes on the photos. Nobody has checked them on the street. A side hidden by trees or smeared has no line, and its walls count as unread. The Town Hall was in scaffolding in 2022.

Add new buildings at the end of `public.json`, as the readings go by their place in it. `walls.mjs public` numbers each building's sides afresh, and a side can get another's number when anything about its walls has changed. The readings then land on the wrong side without an error, so look at `check`'s sheets after running it.

A wall of glass, `c`, becomes a grid of panes, and the bake cuts the wall away where they go. It writes the holes to [glass.json](fronts/glass.json). `npm run bake:models` then puts [real panes](../cities/wellington/civic/glass.ts) in them, with a made-up room behind each that goes no further back than the building does, and no higher than the roof just inside, as many of these walls go on above it. The rooms light up at night. Libraries, pools and theatres are fully lit, and clubs and halls by chance. Homes, hotels, hospitals and offices go room by room, with the shops at street level mostly lit. Run it after any building bake that says the glass has moved. Coarser tiles keep their whole walls, which hide the rooms. Walls over 24 m are cut into lengths, as the window file has only 256 places along each. Hand readings come first: where a suburb has its own for the same wall, [place.mjs](fronts/place.mjs) drops them.

The window file only lays out four-cornered walls. Others, with a slope, a step, a corner cut out or a slight curve, are found by [bays.mjs](fronts/bays.mjs), and their openings go on flat panels 4 cm in front of the wall's furthest point. The window file marks those panels, so that the close-up windows lie on them. Set back into the wall as usual, they'd be behind it. Changing how that file joins walls can renumber these sides, so check their readings against the photos again if you do. `elevations.py odd 77` draws those sides, as `77/odd1` and on. They can't be cut, so their glass is painted on and has no room behind it. A pane of a glass wall that crosses a slope is cut short to fit. Facets under 1.1 m wide, 3% of public buildings' walls, can't be read at all.

What their walls are made of, and how pale, is in [public-walls.txt](fronts/public-walls.txt), a line to a building, which Claude graded by eye off the same photos. The estimates had many of them wrong: brick churches in weatherboard, white ones in grey. [dress.mjs](fronts/dress.mjs) puts it on every level's tiles. A block the council has joined to its neighbours gets only the material, as one grade would paint the neighbours too.

### Buildings modelled by hand

613 buildings have a model in [civic](../cities/wellington/civic/index.ts), made by looking at photos and measuring off them. Nothing of the photos is in the repo. A model is either the whole building or what the council's block lacks, such as a tower, a porch, columns or a sign. Each file's first comment says what was taken from where and what's a guess. No street photo of the outside was to be found for the Court of Appeal, St Jude's, the Karori Cemetery chapel, the Khandallah church, the Kurinji temple, St Thomas More in Wilton, the Interislander terminal or the two churches in Newlands, so those go by the council's own photos from the air. The band rotunda in Oriental Bay is shown boarded up, as it was in 2025, and the Town Hall's new wing is off the council's drawings. Check both against photos once they're open. The wall over the car park at the Wellington Sea Market goes by a photo from before the shop was repainted, so look at it too. Dixon Street Flats and Ashleigh Court are drawn without the scaffolding they were last seen in, and Park Road Post goes by one photo from about 2010. The council surveyed the old Court of Appeal on Ballance Street and the Albemarle Hotel in scaffolding too, so those are whole models. No photo of the whole front of Wharenui Apartments was to be found. Old photos are all there was for some: the Island Bay rotunda goes by one 200 pixels wide, The Wedge by one from 2007, the Thorndon fire station by some from 2012, and William Booth College and Carrigafoyle by some from 2014. The Dowse and the Petone Settlers Museum are the only two in the Hutt, which has no council wall photos and only flat boxes for buildings. So their plans and heights are off the lidar, with the architects' drawings for the Dowse, and the sides no photo shows are guessed: the Dowse's back, and Petone's on the beach. An outline from OpenStreetMap can be metres out there, as the Dowse's was, so `public.json` has that one from the drawings. The Living Pā and Pipitea Block at Wellington Girls' College have outlines of our own there too: the first is newer than the survey, and the second is joined in it to a tower that came down by 2024.

The central-city buildings, sites 431 to 536 and Archives New Zealand, are weighted to Te Aro and Courtenay Place, where middling-height blocks had no windows at all. Their upper floors are measured. Most of their street level isn't: a verandah hides it from the council's cameras, and shops change, so it's a guess wherever no recent photo shows it. The signs that are drawn go by photos from 2021 to 2025. Hyams, West Plaza, NZ Insurance, Old Wool House, the upper floor of Manners Corner and the 1907 building on Cuba Mall go by the council's photos from the air alone. The Press Hall adds only photos from inside, and the McDonald Building one that shows its left edge. The upper part of Kelburn Chambers goes by a photo from the 1960s. The back of 7 Waterloo Quay hasn't been photographed since it was rebuilt in 2019 to 2023, so it's made to match the front. 1 Whitmore Street was half built in the survey, and has no doors here because no photo shows them. 26 Allen Street had a demolition order in 2018 but still stood in 2025. The patterns on Heke Rua, the national archives, were made with mana whenua, so only their rhythm is kept and no motif is copied. Banks', insurers', telephone companies', hotel chains' and accountancy firms' signs are left off throughout.

Most businesses' names are left off too, because businesses come and go. Their boards and hanging signs are there, but blank. What's written on a model is the building's own name, a number or a date, old lettering that's part of the building, or one of a few places that are landmarks themselves, such as Slow Boat Records and the Sea Market. Don't add a tenant's name or logo to a new model.

Artists' pictures of people are left off as well: the portrait on the north end of Shed 1, the mural on Ortega, the painting on the old Museum Hotel, and the statues Solace in the Wind and Woman of Words. The wall is drawn plain. Statues on the older memorials, and figures carved on a building, stay.

Sites 537 to 656 are the shops, bars and warehouses of Riddiford Street in Newtown, Cuba Street from Wakefield Street up to Webb Street, Courtenay Place, and Allen and Blair Streets. Four older sites were modelled with them: the Newtown library and community centre, Dom Polski and Courtenay Central. What's above their verandahs is measured, and nearly everything under one is a guess. Panoramax has open street photos of Riddiford Street and Courtenay Place from April 2025, and hardly any of Cuba Street. These have no street photo of the front at all: 146, 189 and 268 Cuba Street, 148 and 162 Riddiford Street, the Newtown Substation, and 247 Cuba Street as it is now, which is off the council's photos of 2022. The shape of Recidivist's front is off a photo from 1977. Some are likely to change: the Tramway Hotel was boarded up in 2025 and its owner has wanted to pull it down, the members of Dom Polski voted in 2023 to sell, Courtenay Central is drawn shut, as it was before its new front, and the Clarendon Hotel's upper floors and the dry cleaner's at 240 Cuba Street are dark because they're empty. The numbers of 148, 151 and 185 Riddiford Street are guesses. The People's Palace has its north annexe in a file of its own.

Neighbours on those streets often share a verandah, which the council has as one block. Where one model draws a neighbour's part of it, or a plain shopfront for a neighbour nobody has modelled, its file says so (`nextDoor` in [cafeLaz.ts](../cities/wellington/civic/cafeLaz.ts) and [rintoul4.ts](../cities/wellington/civic/rintoul4.ts)). Take that out if the neighbour gets a model.

Sites 657 to 751 are the rest of Victoria University in Kelburn, more of Massey, the hospitals (Wellington, Wakefield, Southern Cross and Bowen), Wellington High, Wellington College and Wellington East Girls' College. Four older sites were modelled with them: 74, 152, 161 and 174. The council's block for the overbridge on Kelburn Parade was solid down to the road, so it's a whole model with the road open under it. Few of these buildings face a street, so most sides are measured off the council's photos from the air and its textured model of 2022, both by the City Council and AAM. These have no photo from the ground at all:

- Victoria: Hugh Mackenzie, Maclaurin, the Boyd-Wilson Arena and 83 Fairlie Terrace.
- Massey: Blocks 1, 2 and 7, and the James Coe Centre.
- Wellington Hospital: Clinical Services, the Emergency Department, the link bridge, administration, Te Whare o Matairangi and the annexe off Mein Street. Mary Potter Hospice next door has none either.
- Southern Cross's older hospital, and Bowen's south block and lodge.
- Wellington High's technology block and marae, Wellington College's library and Brierley Theatre, and East Girls' science and music blocks.

Southern Cross and Wakefield were rebuilt after the ground was surveyed. The ground there is still the old one, 1 to 1.5 m too high at Southern Cross's car deck and as much too low at Wakefield's forecourt. Massey's Kāinga Rua may be called Taranaki 217 from 2027. The gateway to Massey's marae is plain posts and beams with no carving. Not modelled: Gordon Wilson Flats and McLean Flats, which are coming down, the university's houses on Fairlie Terrace and Waiteata Road, Massey's prefabs, Te Hopai rest home and Wellington High's new classrooms on its field.

Each model says what the city's tiles should leave out to make way for it, and [modelled.mjs](modelled.mjs) does that in the building bake:

- `instead: "building"` leaves the block and its lights out at every level. 163 are whole buildings, mostly the smaller ones and those on a campus, along with 40 and 44 Bowen Street, the Living Pā, the dental nurses' school on Willis Street, Wellington Girls' College's two blocks, Tākina, Waitohi, the Beehive, the Carillon, Weir House and the airport's control tower.
- `joined: true` goes with it where the council has the building in one block with its neighbours, as it does Havana Bar, the Thorndon brew tower, Athfield House and most of Wellington East Girls' College. The block stays, and only what `gone` outlines is cut out of it, so the neighbours keep their walls.
- The street survey puts a guessed low wall along the front of most sections. Where a model has its own terrace or steps there, add it to `OWN_FRONTS` in [frontage.py](../traffic/wellington/frontage.py), which leaves the wall out.
- `instead: "glass"` keeps the block, and the model makes its own panes for the holes.
- `gone` lists parts of the block that aren't there in life, by outline and height: the Town Hall's scaffolding, the hoarding round the St James, Te Whaea's straight posts, and the rough towers and spires the churches came with. The council's blocks also carry anything that overhangs straight down to the ground, which made a tower of Te Papa's canopy and lookout and solid drums of the umbrellas outside the Begonia House. A part marked `dark` takes the night lights there with it.
- Windows and doors with a modelled wall over all of them aren't drawn. Close up their sills stand 65 mm out, and would come through it.

The council took outdoor umbrellas all over the city for little buildings too. 274 are drawn as umbrellas, from one [shape](../cities/wellington/umbrellas/shape.ts) and a [list of places](../cities/wellington/umbrellas/places.json) that says what each number is in [index.ts](../cities/wellington/umbrellas/index.ts). They came from 480 small peaked blocks, each looked at in the photos on the 2022 survey and the aerials of 2017, 2021 and 2025. Most of what stands in every year is a gazebo or a tank and is still a block, as are most clotheslines. 15 blocks where there's only deck, junk or bare ground are left out, by [cleared.json](../cities/wellington/umbrellas/cleared.json), with nothing in their place. Peaked blocks that are square, or a little larger or smaller than those, haven't been looked at. To add an umbrella, give it a line in the list.

21 memorials, sculptures and other landmarks that aren't buildings are in [monuments](../cities/wellington/monuments/index.ts), done the same way. They stand on open ground at the height given in each. `gone` works as it does above, `clear` leaves out the trees and scrub the lidar made of one, and `far` draws one on a skyline from anywhere. The Water Whirler isn't there, as it snapped in October 2025.

A building that has come down since the 2022 survey goes in `DEMOLISHED` in [modelled.mjs](modelled.mjs), which leaves its ground empty. St Giles in Kilbirnie is the only one so far.

So run the building bake, then the models bake, after changing any of those or moving a wall. For the rest the models bake is enough.

Two other builds go by the list of models. Within 30 m of one, a fence that OpenStreetMap gives no type is a low railing, and what the photos show as a fence is left out unless a neighbour's building is nearer ([build_fences.mjs](../details/build_fences.mjs)). What they show as a fence is also left out anywhere on the ten campuses in [campuses.json](../details/campuses.json), where it was nearly always a path's edge, a bank or a bike rack. A fence OpenStreetMap has there stays. Add a campus's outline to that file once its buildings are modelled. Trees the lidar saw inside one are left out too, as are those on the airport's paving ([clearance.mjs](../traffic/clearance.mjs)). Run both after adding a model, `clearance.mjs` with `--write`. Trees are published from `public/roads/wellington/trees.json`, which the street build makes from its list, so run `npm run build:assets -- wellington` and `scripts/trees/pack.ts` after it.

The models bake puts each model in the city tiles it stands in, at levels 5, 6 and 7, in files beside the city's own ([buildings.ts](../cities/wellington/buildings.ts)). A whole building is drawn from anywhere. A part that's added to one of the council's goes at 5 m a pixel.

Each comes down in steps with distance, made by [steps.ts](../models/steps.ts) in the same bake, so a new model needs nothing done for it. The model as written is only fetched and drawn within about 350 m, in a window 700 px tall. Past that go the faces under 10 cm wide, past about 900 m those under 30 cm, and past about 1.5 km those under 50 cm. [plainer.ts](../models/plainer.ts) picks what goes. It never moves what's left, because walls are built in layers a few millimetres apart and the usual simplifier pushed them through each other. Instead each face left takes the mean grey and glow of what it now stands for, so that a ribbed roof is no paler without its ribs. Narrow faces stay where there'd be a gap without them, as on a wall of louvres.

[rooms.ts](../models/rooms.ts) takes the rooms out of a model that has glass, and [panes.ts](../models/panes.ts) works out how they look through it from further off. A model only has to shut its rooms in: a gap in a wall, or a doorway with no door, leaves what's behind it to be drawn at every distance. If a building is only a front on the council's block, that block counts as shutting it in.

Look at a model with `?off=detaillod`, which draws them all whole at any distance, and without. Making the steps takes a few seconds a building, so they're kept in `.cache/modelled` by a hash of the model and of `plainer.ts`, `steps.ts`, `rooms.ts`, `panes.ts`, `inLine.ts` and `rays.ts`. A tile whose hashes haven't changed isn't made again, with or without that cache. A bake after a change to one of those six files takes over two minutes.

Both materials are in [modelMaterials.ts](../../src/components/scene/buildings/modelMaterials.ts). One's solid, and lit from within by the same hours as windows are. The other's glass, whose frames the shader draws. The models are laid out along a wall with [elevation.ts](../cities/wellington/civic/elevation.ts), [joinery.ts](../cities/wellington/civic/joinery.ts), [faces.ts](../cities/wellington/civic/faces.ts) or [sides.ts](../cities/wellington/civic/sides.ts), which overlap. Start a new one with `elevation.ts`.

## Large buildings

A building with over 400 m² of roof, or over 12 m tall, has no estimated windows. Its walls are blank unless they were read or [measured](tower_patterns.json), and at night it has a lamp every 18 m, like the halls and sheds. Houses keep their estimates whatever their size, and so do smaller shops and offices. [large.mjs](fronts/large.mjs) does this in the bake, to 3,986 buildings, and blanks the same ones on the coarser tiles. More than half are in Lower Hutt, Upper Hutt and Porirua, where there are no wall photos to read.

## Roof and wall greys

Each building's seed holds how pale its roof and its walls are, read off photos. With the roof dump from the `rooftones` step in place, run these to make them again:

```sh
PY=.cache/facades/venv/bin/python
$PY scripts/buildings/sample_faces.py
$PY scripts/buildings/build_wall_tones.py check
npm run build:assets -- walltones rooftones buildings shelters
```

The `shelters` step has to follow whenever a grey changes. `public/roads/wellington/obstacles.json` names the council’s own bus shelters, and the blocks it has standing in roads, by their whole seeds. With the old names they all come back. A test in `cityPreparation.test.ts` fails if one tile’s names are out of date.

[sample_faces.py](sample_faces.py) reads points spread over every wall and roof of the council's textured models, about ten minutes for all 56 suburbs. It keeps how light and how blue they are, a side at a time, in `.cache/buildings/faces`.

[build_wall_tones.py](build_wall_tones.py) turns those into a grade from 0 for black to 10 for white. A white wall in shade is darker in a photo than a brown one in the sun, so it first fits the light on walls facing each way, in 400 m blocks. Most suburbs were flown in the morning, the northern ones in the afternoon. Three small regressions then learn from [wall_grades.json](wall_grades.json), which Claude graded by eye from their photos: 232 houses drawn at random in five suburbs, and 316 buildings from all over that look dark. `check` grades each suburb by the others. On the random houses r is 0.74, and a dark house comes out below a pale one 95% of the time. The grades haven't been checked on the street.

Black paint has to stay black, and the photos make that hard. In the shade a brick wall is as dark as a black one, so the regressions also go by how red a wall is beside the pale ones facing the same way. Of 35 black buildings, one comes out mid-grey. Brick still comes out somewhat dark: 3.7 on average against 4.5 by eye. `WALL` in `wall.ts` runs from 0.018 to 0.34, about as far apart as black and white paint really are.

A house behind trees shows mostly shade and used to be called dark for it, so houses are only ranked against others that are seen about as well. 95,970 of the 105,259 council models have a grade. The rest are nearly all sheds and houses hidden by leaves. They get one drawn from the city's own spread, and so does everything past Wellington City, where no photos show the walls.

[build_roof_tones.py](build_roof_tones.py) reads the 2025 aerial photos, then the council's own for the roofs those miss. That covers 192,458 of 204,087. The two sets were taken three years apart and agree with an r of 0.72.

The council's ids repeat between wards: 78,418 of its models share one. Anything kept by building needs `keyOf` in the tile build or `key_of` here, which add the first corner. The roof greys went by id alone until December 2026, and nearly half of Wellington City had another building's.

`?off=tones` hashes both again, for a comparison.

## Offline window study

Run these commands from the project root with the normal building inputs cached.

```sh
node scripts/buildings/build_tiles.mjs --window-study
node scripts/buildings/preview_windows.mjs
npm test -- test/scene/buildingWindowLayout.test.ts
```

Open `.cache/window-layout/index.html` directly in a browser. Press 1 for the shader and 2 for geometry. Click an opening to inspect its coordinates, then use Close-up to see its frame at an angle. The two views share the same camera and building shell. The study stops before the building bake writes any public assets. It uses a flat ground plane at the entrance for inspection.

The first step saves near meshes and wall pairs in `.cache/window-layout/walls.json` for selected WCC models within 180 m of three sample points. It skips small buildings, measured towers, windowless models and deck cuts. The second step can be rerun independently after changing the [layout rules](window_layout.mjs). It writes `.cache/window-layout/openings.json` keyed by the same building IDs as the Newtown trial. Each plane has an NZTM origin, a unit right vector and boxes in the form `[kind, left, right, sill, head]`. Left and right are distances from the origin in metres. Sill and head are source elevations before any terrain adjustment. The midpoint along the wall is `origin + right * (left + right) / 2`. The companion details array holds an identifier, source, pane count and rail position for each box.

The study uses estimated openings throughout. A future caller can pass detector planes as the second argument of `layoutBuilding`. Matching boxes take precedence and the rules fill unoccupied bays. A street-facing entrance is an estimate from the nearest road and wall grade. Walls on shared boundaries and behind projecting wings can receive hidden openings. Recessed walls under awnings can also belong to houses.

The [viewer](window_viewer.mjs) uses a WebGL texture of rectangles for the flat version. The [close mesh](window_mesh.mjs) cuts the same rectangles out of the wall, adds reveals and recesses the panes by 14 cm. The linear shader lookup and full-building mesh are for visual comparison. The city loads these details per wall within level 7.

## Close views in the city

[shell.mjs](shell.mjs) makes the level 7 mesh of each building from its own closed shell, so no step can leave a gap. The council’s models are watertight apart from the ground, where it adds a skirt. Triangles are gathered into flat facets that share their edges. Under a pitched roof the walls move in as whole planes to leave 45 cm eaves with a board, a soffit and a gutter. A wall that can’t move without folding something stays put, and the roof carries on past it as a strip. If the moved parts no longer meet, the building is built again without eaves. Ridges and hips get a folded capping.

Past the council’s models a house is a set of roofed boxes that overlap. [close_mesh.mjs](close_mesh.mjs) looks up the neighbours that leave no room for eaves, and cuts away the parts of each wall that are inside another box of the same house. That was 22% of their wall area, and windows used to land on it. Levels 5 and 6 still use the [older simplifier](roof_simplification.mjs) and [eaves](eaves.mjs).

Run `npm test -- test/scene/closeMesh.test.ts` after changing any of this. It looks at four Johnsonville houses and some overlapping boxes from all round, and fails if the inside of a wall shows.

The bake runs the same layout rules on eligible low-rise walls after generating the roof, awnings and supports. The [WIN1 file](window_tiles.mjs) next to a level 7 tile stores four vertex references per wall and the opening boxes. Horizontal distances are fractions of wall width and heights are centimetres above the wall foot. Each file names its matching building hash. The optional fifteenth manifest field versions the layout URL. Keep both files with the manifest when copying tiles. Measured panels, towers, small outbuildings and windowless structures keep their existing treatment.

The tile worker fetches the layout and shell together. The [window atlas](../../src/components/scene/buildings/windowAtlas.ts) stores each wall’s corner heights, opening count and first opening ID followed by its WIN1 rectangles. The shader draws these on the original two triangles at every level 7 distance. The [street renderer](../../src/components/scene/buildings/windowDetail.ts) replaces facing walls with recessed geometry within 22 m on the reflection-enabled preset or 14 m on the lighter preset. Both paths and the light spill use the same tile-local opening IDs, independent of where the tile lands in the atlas. Measured rectangles can replace the estimated ones in the bake without a renderer change. Coarser tiles and walls without a usable layout keep the procedural grid.

For larger walls the [tile worker](../../src/components/scene/buildings/windowLayout.ts) groups the rectangles into cells about 3 m wide and 2.85 m high. Each cell lists up to four opening numbers. The shader checks the original bounds of those candidates, including any opening that overlaps two cells. Small, very sparse or densely clustered layouts keep the full list. The index lives in the atlas after each wall’s rectangles and leaves the WIN1 file unchanged.

The tile worker also gets each close tile ready to be drawn cheaply:

- [trimLast.ts](../../src/components/scene/buildings/trimLast.ts) puts boards, soffits, cappings and posts at the end of the index, so shadows can leave them out.
- [farIndex.ts](../../src/components/scene/buildings/farIndex.ts) adds a second, plainer index without them, drawn past 220 m. Walls with windows are the same in both. Where walls and roofs meet they share corners in it, as each face takes its façade word from its first corner alone. `?off=eavesreach` uses the full one at any distance.
- [wallEnds.ts](../../src/components/scene/buildings/wallEnds.ts) finds which ends of a wall are outside corners. Weatherboard houses get corner boards there, and about half of the suitable walls a downpipe.

The shader draws the rest: gutters, shade under the soffit, concrete bases, corrugated iron and concrete roof tiles. `?off=dressing` switches those off. [iron.ts](../../src/components/scene/buildings/iron.ts) has the steel roofs: 76 mm corrugate, or ribbed sheet on sheds, and past where that can be drawn a highlight stretched across the sheet by the slopes you can no longer see. Some of the paler roofs are bare zinc, which also reflects the sky; which ones is a guess. `?off=iron` makes them as matt as the walls. By day a room is lit by the sky’s light on its own window, so it stays darker than the wall round it.

To inspect the transition with a fixed camera use `?off=windowdepth` for the shader alone or `?off=streetwindows` for the original procedural grid. Run `npm test -- test/scene/buildingWindowDetail.test.ts` to check the shared window data, Kelburn dormer, joins and restoration of pooled indices.

## Room interiors

Nearby glass shares one [64 px cubemap](../../src/components/scene/buildings/roomMap.ts) with four greyscale rooms, one per channel. The [interior shader](../../src/components/scene/buildings/interior.ts) intersects the view ray with a box behind the pane and samples the cube once. Room depth, layout and covering come from the same opening ID as the window light. The curtains and blinds use pane coordinates so they stay put as the camera moves. They follow civil twilight and Wellington’s hourly occupancy curve. Both window emission and light spill are neutral grey.

Measured towers, panel cladding and procedural grids of at least four storeys favour office interiors and venetian blinds. Other façades favour homes and net curtains. This is an architectural estimate. The detail fades from 24 to 48 m, with no interior geometry or extra draws. Use `?off=interiors` for a cost comparison at the same camera and time.

## Finding roof openings

The [reviewed exceptions](roof_recovery.json) apply only to L7. Keys combine the WCC feature ID and the floored NZTM easting and northing of the roof centre because IDs recur across wards. The `roof` group keeps the original roof triangles, including small islands, with the standard eaves and canopy treatment. The `shell` group also needs the original upper walls and undersides. These meshes already contain the canopies. The [recovery step](roof_recovery.mjs) uses their open ground boundary to rebuild the bottom strip as paired triangles for the window layout. Only use this option on shells whose open edges follow the terrain. Bridges, measured facades and edited models keep their existing treatment.

For the initial list we tried the original roof first. We kept that option where all nine views were clear and at least 90% of the largest missing patch returned within 55 cm of the source depth. Other reviewed buildings used the shell. The audit reports how many listed models it matched and which ones returned to the shortlist. Review new candidates before adding them. An audit never changes the list.

Run `npm run audit:roofs` after building the tiles. Open `.cache/roof-audit/index.html` to inspect candidates or read `.cache/roof-audit/report.json` for the individual patches. The audit reads the cached council models and installed L7 meshes without rewriting tiles. It uses the normal WCC download cache on a cold run. Set `BUILDINGS_OUT` to check a different complete tile directory. Use `ROOF_TILE=66/69 npm run audit:roofs` to restrict the comparison to the Newtown example. Each run replaces the previous report.

The audit matches models by tile, shading seed and location. An isolated building is viewed from overhead and eight shallow angles. A connected patch is suspicious if front faces blocked the view in the source and the finished mesh leaves a gap enclosed by other faces. At an oblique angle at least half the patch must also expose the back of a surface. The test skips the lowest two metres and narrow cracks. It samples at 20 cm or more for large buildings and ignores patches smaller than 0.2 m² or five samples. Areas are approximate and vary by viewing angle. One opening can produce several rows.

The Shortlist filter shows one result per model with a patch of at least 2 m² and flags from three or more directions. A single view may identify a real gap, as in the Newtown dormer example. Treat these as leads for inspection. Joined buildings, intentional openings, overlapping models and changes to awnings can all trigger a flag. Closed but distorted geometry, gaps at the silhouette, hidden holes and shader or runtime changes can escape detection. Unmatched models may have been deliberately omitted from the city. Seed collisions can also affect matches. The audit covers WCC models with retained source meshes, excluding regional footprint extrusions.

## Roof estimates and Newtown openings

Create a virtual environment with the dependencies below. The opening detector also needs PyTorch. Start with the WCC roof dump and survey from `npm run build:assets -- character`. The roof estimator alone needs the first two Python scripts and no image download.

```sh
python3 -m venv .cache/facades/venv
PY=.cache/facades/venv/bin/python
"$PY" -m pip install -r scripts/buildings/facade-requirements.txt
"$PY" scripts/buildings/facade_roofs.py
"$PY" scripts/buildings/classify_facades.py --roofs-only
"$PY" -m pip install 'torch>=2.6,<3'
"$PY" scripts/buildings/facade_sheets.py --areas Newtown --limit 128 --newtown-examples
"$PY" scripts/buildings/opening_model.py
"$PY" scripts/buildings/find_openings.py
npm run build:assets -- buildings
```

- Roof scores of at least 0.80 qualify for style assignment. The later class falls through to the roof rules. The estimator supplies no storey count.
- The local model trains on synthetic frames, shadows and occlusions. It runs on Apple MPS, CUDA or CPU. The detector reads all cached leaf resources for the specified service directories (default `Newtown_3D_Buildings`). It rectifies individual planes at 12 pixels per metre, filters components by size and local contrast and emits NZTM origins, unit right vectors and boxes in metres with absolute elevations. Doors require evidence near the bottom of the wall.
- Inspect `openings.png` for a sample of green window and orange door candidates. A positive `--limit` on `find_openings.py` writes only `preview.png` and `preview.json`. A full run replaces the candidate set for all areas, so include every desired service in a single run.
- The tile builder projects boxes onto parallel walls under the eaves. Accepted rectangles become flush faces in the existing mesh. Only the surrounding wall loses its grid. Missed openings on a partially detected wall can leave blank patches. Shadows, trees and low resolution affect detections. The placement is an estimate. Check `openings-newtown` and `openings-newtown-night` in the screenshot suite.
- Run `"$PY" scripts/buildings/test_facades.py` and `npm test -- test/scene/building*.test.ts` to exercise projection, detection filters, geometry and decoding.

## Residential rules and central-city measurements

The normal `buildings` step infers house types before simplifying any roof. The [house rules](../cities/wellington/character.ts) use area, approximate width, height, pitch, roof depth and triangle count. A building seed breaks ties deterministically. The seven families are villa, bay villa, bungalow, state house, broad 1970s–80s glazing, plaster-era house and contemporary terrace. These describe the artwork. They do not establish actual age, condition or residential use.

[The tower measurements](tower_patterns.json) are derived from the 2022 WCC and AAM textured models (CC BY 4.0). Rebuild the roof dump with `npm run build:assets -- character` first. With the Python environment above, run the following to refresh the measurements and tiles. This uses no PyTorch or paid API.

```sh
.cache/facades/venv/bin/python scripts/buildings/tower_patterns.py --fetch --write
npm run build:assets -- buildings
```

Inspect `.cache/facades/towers.png` for the largest measured face on each building. Omit `--write` for a preview and omit `--fetch` to use only the local cache. The script selects central roofs at least 35 m tall and a handful of lower landmark precincts. It estimates bay pitch, storey height and offsets by looking for repeating changes in brightness on each rectified wall. The strongest floor spacing can extend onto adjacent returns. The tallest façades have hand-tuned overrides based on the photographs. The council joins some neighbours into one block, and one override can't be right for all of those: the T&G Building was given the dark glass of the HSBC Tower behind it, and so was the tower's concrete side. `FACES` gives single walls of a block a pattern of their own, or none if they're plain.

Each measured elevation takes priority on its own wall. Other sides of that building reuse the window type, bay spacing and absolute floor heights from a large measured face near the same roof height. With a single elevation, that pattern wraps the entire building. These returns are artistic estimates. Their horizontal offsets are anchored to the source corner so splitting a wall into segments does not restart the repeat.

Each matched wall stores two repeat coordinates per corner, in 1/32 units. The shader draws punched windows, ribbon glazing, vertical fins or a curtain wall using the same coordinates for daylight and occupancy. No per-window geometry or aerial photos are needed for these walls. Compare the `architecture-` views in the screenshot suite.

## Optional image comparison

Use a Mac with the Swift compiler and Vision feature print revision 2. The pilot was tested with Python 3.13. It reads the WCC roof dump produced by `npm run build:assets -- character`. If missing, it regenerates the dump from the normal building build inputs. Refresh it after changing WCC models.

```sh
python3 -m venv .cache/facades/venv
.cache/facades/venv/bin/python -m pip install -r scripts/buildings/facade-requirements.txt
FACADE_PYTHON=.cache/facades/venv/bin/python bash scripts/buildings/facades.sh
```

Open `.cache/facades/review.html` directly. Choose a model and filter to mistakes. Each strip links to a full sheet. The default sample takes 128 deterministic leaf nodes per suburb across seven suburbs. A leaf can contain several houses. Downloads and image features are cached. Keep multiple survey areas in any custom sample so every training fold contains all four classes.

`--areas all --limit 0` requests all available suburb layers. This can require many thousands of requests and gigabytes of disk. Run the pilot first to assess whether wall evidence is useful. To refit on the existing sheets, run `.cache/facades/venv/bin/python scripts/buildings/classify_facades.py`.

## Reading the results

- The [Wellington City Council and AAM 2022 textured models](https://www.arcgis.com/home/item.html?id=87b901fd13d3411b83ccd6ed9eb33d0e) are reprojected into wall elevations under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). All four plan bounds must match a single WCC roof within 10 cm. The code selects 50–450 m² of projected roof triangles and heights of 3.2–13 m. This size filter can include non-residential buildings and miss houses.
- Labels come from the [WCC and Boffa Miskell survey](https://www.arcgis.com/home/item.html?id=4b283432016649bba328210a87e19a58). The groups are villa or cottage, bay villa, bungalow or Arts and Crafts, and unstyled properties explicitly dated post-1930. Rare ungrouped styles are excluded. These labels cannot establish cladding, glazing, or the location of openings.
- The classifier holds out an entire survey area at a time, grouping Holloway Road with Aro Valley. Survey areas overrepresent older housing. Performance elsewhere is unknown. The displayed scores are uncalibrated model estimates.
- `metrics.json` includes accuracy, macro F1 and confusion matrices in class order, with true labels on rows. Compare `roof_paired`, `vision` and `combined` for the same training examples. The review page uses `roof_full` and `combined_full`, which also use survey roofs without photos in the training areas. The combined model averages roof and wall scores. `strong` counts top scores of at least 0.8.
- `candidates.npz` stores WCC keys and roof scores. `image_indices` maps the smaller image score array back to those keys. Labelled rows have held-out predictions. All others have estimates from models fitted on all available labels. Only the roof estimates feed the asset build. Photo and combined scores are for evaluation.
