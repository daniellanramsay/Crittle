"""Creates the empty art document for the cat (A10; docs/ART-GUIDE.md section 5).

Run it inside Krita, not from a terminal: Tools > Scripts > Scripter, then
File > Open this file, and click the run arrow. A new document opens with every
group and layer named, and the Output tab says whether they all came out right.
Save the document yourself as art/source/cat.kra.

It only ever creates a new document: it never opens, changes or saves a file.

Scripter calls any function named main() by itself, so this file has none and
makes its one call at the bottom. That way it runs exactly once, however it is
started.
"""
from krita import Krita

SIZE = 2048  # pixels, square (ART-GUIDE section 2)
RESOLUTION = 300.0  # Krita's default; the game ignores it (DECISIONS section 6)
COLOUR_MODEL = "RGBA"
COLOUR_DEPTH = "U8"
SRGB_PROFILE = "sRGB-elle-V2-srgbtrc.icc"

# Each part's layers, bottom to top, in the order the game paints them (PLAN
# section 8.7), so the part looks right in Krita. The pivot dot goes on top,
# where it is easy to find.
COAT = ["region", "points", "stripes", "spots", "patchA", "patchB", "shade", "light", "line", "pivot"]
EYE = ["region", "shade", "light", "line", "pivot"]
TONGUE = ["line", "pivot"]  # no key colour suits a tongue, so it is painted on line

# The 29 groups (ART-GUIDE section 3), top to bottom as Krita's Layers docker
# shows them. Near parts sit over far ones, so the sitting cat looks right as
# you draw it. The lying parts and the breed variants come last.
GROUPS = [
    ("lid_near", COAT),
    ("lid_far", COAT),
    ("eye_near", EYE),
    ("eye_far", EYE),
    ("tongue", TONGUE),
    ("mouth_open", COAT),
    ("ear_near", COAT),
    ("head", COAT),
    ("ear_far", COAT),
    ("front_leg_near", COAT),
    ("hind_leg", COAT),
    ("chest", COAT),
    ("body", COAT),
    ("front_leg_far", COAT),
    ("tail_1", COAT),
    ("tail_2", COAT),
    ("tail_3", COAT),
    ("sleep_head", COAT),
    ("sleep_body", COAT),
    ("sleep_tail", COAT),
    ("head@fold", COAT),
    ("ear_near@fold", COAT),
    ("ear_far@fold", COAT),
    ("ear_near@siamese", COAT),
    ("ear_far@siamese", COAT),
    ("tail_1@slim", COAT),
    ("tail_2@slim", COAT),
    ("tail_3@slim", COAT),
    ("sleep_tail@slim", COAT),
]


def create_art_document():
    app = Krita.instance()
    profile = SRGB_PROFILE if SRGB_PROFILE in app.profiles(COLOUR_MODEL, COLOUR_DEPTH) else ""
    document = app.createDocument(SIZE, SIZE, "cat", COLOUR_MODEL, COLOUR_DEPTH, profile, RESOLUTION)

    # A new document can start with a filled layer of its own. It goes once the
    # groups are in, so the document is never left empty and the canvas ends up
    # transparent.
    starting_layers = document.topLevelNodes()
    add_groups(document)
    for layer in starting_layers:
        layer.remove()

    document.waitForDone()
    problems = find_problems(document)
    document.refreshProjection()
    app.activeWindow().addView(document)
    report(document, problems)


def add_groups(document):
    root = document.rootNode()
    below = None
    for name, layers in reversed(GROUPS):
        group = document.createGroupLayer(name)
        root.addChildNode(group, below)
        add_layers(document, group, layers)
        group.setCollapsed(True)  # 29 tidy rows instead of 272
        below = group


def add_layers(document, group, layers):
    below = None
    for name in layers:
        layer = document.createNode(name, "paintlayer")
        group.addChildNode(layer, below)
        below = layer


def find_problems(document):
    """Reads the document back, so a wrong name shows now and not in Phase 5."""
    found = {group.name(): [layer.name() for layer in group.childNodes()] for group in document.topLevelNodes()}
    wanted = dict(GROUPS)
    problems = ["Missing group: " + name for name in wanted if name not in found]
    problems += ["Unexpected group: " + name for name in found if name not in wanted]
    for name, layers in wanted.items():
        if name in found and sorted(found[name]) != sorted(layers):
            problems.append("Wrong layers in " + name + ": " + ", ".join(found[name]))
    return problems


def report(document, problems):
    layer_count = sum(len(layers) for _, layers in GROUPS)
    print("Colour: " + document.colorModel() + ", " + document.colorDepth() + ", " + document.colorProfile())
    if problems:
        print("The document opened, but these need fixing. Copy them to Claude Code:")
        for problem in problems:
            print("  " + problem)
    else:
        print("Done: " + str(len(GROUPS)) + " groups and " + str(layer_count) + " layers, all named correctly.")
        print("Now save it as art/source/cat.kra.")


create_art_document()
