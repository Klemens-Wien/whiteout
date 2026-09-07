import math
import bpy
from mathutils import Vector
from factory.png import write_png


COLORS = ['orange', 'white', 'navy', 'ink', 'cyan', 'ice', 'teal', 'snow',
          'rock', 'stone', 'wood', 'gold', 'pine', 'fir', 'spruce', 'mist']


class Art:
    def __init__(self, ctx):
        self.ctx = ctx
        palette = [bytes.fromhex(c.lstrip('#')) for c in ctx.profile['palette']['colors']]
        size = 128
        pixels = bytearray()
        for y in range(size):
            for x in range(size):
                swatch = (y // 32) * 4 + x // 32
                grain = 0.97 + 0.025 * math.sin(x * 1.7 + y * 0.2)
                pixels.extend((*[round(c * grain) for c in palette[swatch]], 255))
        path = ctx.source / 'textures' / 'whiteout-palette.png'
        write_png(path, size, size, pixels)
        image = bpy.data.images.load(str(path)); image.pack()
        for material_name, roughness, metallic in [('winter-atlas', .7, .02), ('visor-atlas', .19, .55)]:
            material = bpy.data.materials.new(material_name)
            material.use_nodes = True
            shader = material.node_tree.nodes.get('Principled BSDF')
            shader.inputs['Roughness'].default_value = roughness
            shader.inputs['Metallic'].default_value = metallic
            texture = material.node_tree.nodes.new('ShaderNodeTexImage'); texture.image = image
            material.node_tree.links.new(texture.outputs['Color'], shader.inputs['Base Color'])
            ctx.materials[material_name] = material
        for color in COLORS:
            ctx.materials[color] = ctx.materials['winter-atlas']

    def paint(self, obj, color, parent=None, gloss=False):
        index = COLORS.index(color)
        for layer in obj.data.uv_layers:
            for uv in layer.data:
                uv.uv = ((index % 4 + .2 + (uv.uv.x % 1) * .6) / 4,
                         (3 - index // 4 + .2 + (uv.uv.y % 1) * .6) / 4)
        if gloss:
            obj.data.materials.clear()
            obj.data.materials.append(self.ctx.materials['visor-atlas'])
        if parent:
            self.ctx.parent(obj, parent)
        return obj

    def box(self, name, loc, dim, color, parent=None, bevel=.02, rotation=None):
        return self.paint(self.ctx.box(name, loc, dim, color, bevel, rotation), color, parent)

    def sphere(self, name, loc, scale, color, parent=None, gloss=False):
        return self.paint(self.ctx.sphere(name, loc, scale, color), color, parent, gloss)

    def beam(self, name, start, end, radius, color, parent=None, vertices=10):
        return self.paint(self.ctx.beam(name, start, end, radius, color, vertices), color, parent)

    def mesh(self, name, vertices, faces, color, parent=None, smooth=False):
        return self.paint(self.ctx.mesh(name, vertices, faces, color, smooth), color, parent)


def loft(art, name, levels, color, parent, sides=8):
    vertices = []
    for x, y, z, width, depth in levels:
        vertices.extend((x + math.cos(i * math.tau / sides) * width,
                         y + math.sin(i * math.tau / sides) * depth, z) for i in range(sides))
    faces = [tuple(reversed(range(sides)))]
    for j in range(len(levels) - 1):
        for i in range(sides):
            a = j * sides + i; b = j * sides + (i + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    faces.append(tuple(range((len(levels) - 1) * sides, len(levels) * sides)))
    return art.mesh(name, vertices, faces, color, parent)


def snowboard(art, parent):
    sections = [(-.91, .018, .13), (-.86, .11, .085), (-.72, .161, .039),
                (-.4, .151, .031), (0, .132, .032), (.4, .15, .031),
                (.73, .164, .045), (.88, .116, .108), (.94, .018, .155)]
    vertices = []
    for y, width, z in sections:
        vertices.extend([(-width, y, z), (width, y, z), (-width, y, z + .032), (width, y, z + .032)])
    faces = [(0, 2, 3, 1)]
    for i in range(len(sections) - 1):
        a = i * 4; b = a + 4
        faces.extend([(a, b, b + 1, a + 1), (a + 2, a + 3, b + 3, b + 2),
                      (a, a + 2, b + 2, b), (a + 1, b + 1, b + 3, a + 3)])
    a = (len(sections) - 1) * 4; faces.append((a, a + 1, a + 3, a + 2))
    art.mesh('carved camber snowboard', vertices, faces, 'white', parent)
    for y, z in [(-.65, .081), (.62, .082)]:
        art.box('cyan board panel', (0, y, z), (.218, .24, .004), 'cyan', parent, .009)
        art.box('navy board racing slash', (.02, y, z + .005), (.045, .19, .004), 'navy', parent, .002,
                rotation=(0, 0, -.3))
    art.box('orange center graphic', (0, 0, .07), (.087, .30, .005), 'orange', parent, .007)
    for y in [-.36, .36]:
        art.box('binding base', (0, y, .092), (.31, .145, .037), 'ink', parent, .011)
        art.box('heel cup', (-.13, y, .14), (.045, .16, .105), 'cyan', parent, .012)


def rider(art):
    ctx = art.ctx
    root = ctx.part('rider_root')
    board = ctx.part('board', parent=root)
    snowboard(art, board)
    torso = ctx.part('torso', location=(0, 0, .97), parent=root)
    loft(art, 'technical jacket', [(0, 0, .83, .18, .225), (.055, 0, .94, .21, .25),
         (.08, 0, 1.22, .218, .268), (.055, 0, 1.40, .205, .29), (.055, 0, 1.45, .155, .22)],
         'orange', torso)
    art.box('dark jacket hem', (.035, 0, .875), (.385, .47, .075), 'navy', torso, .018)
    art.box('rear white shoulder stripe', (-.15, 0, 1.29), (.039, .448, .075), 'white', torso, .008)
    art.box('front zip', (.287, 0, 1.157), (.018, .018, .415), 'ink', torso, .004)
    art.box('chest insignia', (.279, -.128, 1.30), (.019, .085, .072), 'white', torso, .007)
    art.box('rescue pack', (-.168, .005, 1.15), (.16, .34, .33), 'navy', torso, .025)
    art.box('pack cyan spine', (-.255, .005, 1.15), (.015, .046, .252), 'cyan', torso, .007)
    head = ctx.part('head', location=(.055, 0, 1.44), parent=root)
    art.sphere('raised storm hood', (.052, 0, 1.45), (.17, .18, .12), 'orange', head)
    art.sphere('neck gaiter', (.06, .007, 1.49), (.112, .125, .115), 'ink', head)
    art.sphere('aerodynamic helmet', (.055, .013, 1.63), (.181, .178, .187), 'navy', head)
    art.sphere('goggle seal', (.073, .148, 1.638), (.17, .068, .09), 'ink', head)
    art.sphere('wraparound cyan visor', (.073, .190, 1.645), (.155, .045, .069), 'cyan', head, True)
    art.box('visor white glint', (.065, .229, 1.674), (.15, .006, .011), 'white', head, .002)
    art.box('helmet orange center stripe', (.048, .012, 1.812), (.05, .11, .009), 'orange', head, .005)
    for suffix, y, hand in [('l', .257, (.15, .66, 1.15)), ('r', -.257, (.27, -.63, 1.02))]:
        pivot = ctx.part('arm_' + suffix, location=(.055, y, 1.365), parent=root)
        shoulder = (.055, y, 1.365); elbow = (-.018, y * 1.78, 1.18)
        art.sphere('jacket shoulder', shoulder, (.145, .135, .15), 'orange', pivot)
        art.beam('upper sleeve', shoulder, elbow, .111, 'orange', pivot)
        art.sphere('bent sleeve elbow', elbow, (.108, .106, .108), 'orange', pivot)
        art.beam('lower sleeve', elbow, hand, .091, 'orange', pivot)
        art.sphere('mittens', hand, (.109, .079, .076), 'navy', pivot)
        cuff = tuple(elbow[i] * .15 + hand[i] * .85 for i in range(3))
        art.sphere('white sleeve cuff', cuff, (.096, .088, .072), 'white', pivot)
    for suffix, y in [('l', .33), ('r', -.33)]:
        hip = (-.015, y * .51, .895); knee = (.20, y * 1.07, .54); ankle = (0, y, .21)
        pivot = ctx.part('leg_' + suffix, location=hip, parent=root)
        art.beam('articulated thigh', hip, knee, .135, 'navy', pivot)
        art.sphere('knee shell', knee, (.131, .126, .137), 'navy', pivot)
        art.beam('bent trouser calf', knee, ankle, .105, 'navy', pivot)
        art.box('white knee stripe', (.30, y * 1.07, .56), (.03, .135, .065), 'white', pivot, .007)
        art.box('snowboard boot', (.028, y, .178), (.328, .148, .163), 'ink', pivot, .027)
        art.box('boot strap', (.076, y, .267), (.118, .155, .026), 'ice', pivot, .008)
    return {'title': 'WHITEOUT Alpine Rider', 'materials': 'Original palette atlas, technical fabric and glossy cyan visor',
            'limitations': ['Rigid named articulation pivots; no skin weights or embedded animation clips.',
                             'Runtime game supplies crouch, carve, aerial tricks and wipeout animation.']}


def branch_layer(art, parent, z, radius, height, angle, color):
    sides = 12
    verts = []
    for ring, (fraction, dz) in enumerate([(1, 0), (.79, .20), (.32, .71)]):
        for i in range(sides):
            a = i * math.tau / sides + angle
            r = radius * fraction * (1 if i % 2 == 0 else .77)
            verts.append((math.cos(a) * r, math.sin(a) * r, z + height * dz + (i % 2) * .09))
    verts.append((0, 0, z + height))
    faces = []
    for ring in range(2):
        for i in range(sides):
            a = ring * sides + i; b = ring * sides + (i + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    faces.extend((24 + i, 24 + (i + 1) % sides, 36) for i in range(sides))
    art.mesh('angular winter bough', verts, faces, color, parent)


def pine(art):
    root = art.ctx.part('pine_root')
    loft(art, 'tapered pine trunk', [(0, 0, 0, .19, .17), (.03, 0, 1.8, .12, .11), (0, .03, 4.9, .023, .023)], 'wood', root)
    for z, radius, height, angle in [(.65, 1.32, 1.65, .05), (1.8, 1.05, 1.48, .19),
                                     (2.85, .83, 1.27, .0), (3.72, .58, 1.05, .2), (4.43, .32, .92, .05)]:
        branch_layer(art, root, z, radius, height, angle, 'fir')
        branch_layer(art, root, z + .055, radius * 1.015, height * .98, angle, 'snow')
    return {'title': 'WHITEOUT Snow Pine', 'limitations': ['Static prop; single atlas material, no collision mesh.']}


def rock(art):
    root = art.ctx.part('rock_root')
    levels = [(0, 0, .08, 1.22, .87), (.11, -.03, .42, 1.3, .85),
              (-.16, .015, 1.04, .97, .68), (-.18, .07, 1.52, .59, .44)]
    loft(art, 'slate outcrop', levels, 'rock', root, 7)
    loft(art, 'wind packed snow cap', [(-.15, .02, 1.015, 1.04, .735),
          (-.18, .055, 1.49, .67, .485), (-.24, .10, 1.69, .48, .37)], 'snow', root, 7)
    art.mesh('dark exposed fracture', [(.66,-.43,.22),(.87,-.22,.93),(.45,-.50,1.17),(.51,-.61,.45)], [(0,1,2,3)], 'ink', root)
    return {'title': 'WHITEOUT Snow Slate', 'limitations': ['Static faceted prop; collision is supplied by terrain systems.']}


def flag(art):
    root = art.ctx.part('flag_root')
    art.box('weighted pole foot', (0, 0, .08), (.4, .38, .16), 'navy', root, .04)
    art.beam('safety orange mast', (0, 0, .14), (0, 0, 3.4), .042, 'orange', root)
    art.sphere('pole cap', (0, 0, 3.42), (.06,.06,.065), 'white', root)
    verts = [(0, 0, 3.28), (.83, .05, 3.12), (1.04, -.02, 2.47), (.61, .06, 2.29), (0, 0, 2.53)]
    cloth = art.mesh('cut swallow race pennant', verts, [(0,1,2,3,4)], 'orange', root)
    solid = cloth.modifiers.new('sewn flag thickness', 'SOLIDIFY'); solid.thickness = .014
    bpy.context.view_layer.objects.active = cloth; bpy.ops.object.modifier_apply(modifier=solid.name)
    for side in [-.04, .08]:
        art.mesh('white downhill chevron', [(.15,side,3.08),(.25,side,3.09),(.69,side,2.64),(.56,side,2.57)], [(0,1,2,3)], 'white', root)
        art.mesh('cyan pennant slash', [(.32,side,3.09),(.42,side,3.09),(.8,side,2.67),(.71,side,2.64)], [(0,1,2,3)], 'cyan', root)
    return {'title': 'WHITEOUT Resort Flag', 'limitations': ['Authored bent pennant is static; no cloth simulation.']}


def lodge(art):
    root = art.ctx.part('lodge_root')
    art.box('stone foundation', (0,0,.32), (5.6,4.5,.64), 'rock', root, .12)
    art.box('timber lodge walls', (0,0,1.7), (5.1,4.05,2.6), 'wood', root, .08)
    for x in [-2.48, 2.48]:
        for y in [-1.96,1.96]:
            art.box('dark exposed beam', (x,y,1.8), (.22,.22,2.7), 'navy', root, .025)
    for x in [-1.57, 1.57]:
        art.box('front window frame', (x,2.04,1.81), (1.15,.09,1.18), 'navy', root, .025)
        art.box('warm window', (x,2.095,1.81), (.98,.026,.98), 'gold', root, .015)
        art.box('window mullion', (x,2.12,1.81), (.055,.035,1.02), 'navy', root, .004)
    art.box('entry frame', (0,2.08,1.44), (.97,.14,2.05), 'navy', root, .025)
    art.box('cyan front door', (0,2.17,1.42), (.77,.035,1.88), 'teal', root, .02)
    art.box('door glass', (0,2.193,1.81), (.53,.015,.77), 'ice', root, .015)
    roof = [(-2.93,-2.4,2.99),(2.93,-2.4,2.99),(0,-2.4,4.55),(-2.93,2.4,2.99),(2.93,2.4,2.99),(0,2.4,4.55)]
    art.mesh('gable roof',roof,[(0,3,5,2),(1,2,5,4),(0,2,1),(3,4,5)],'navy',root)
    snowroof=[(x,y,z+.14) for x,y,z in roof]
    art.mesh('thick snow roof',snowroof,[(0,3,5,2),(1,2,5,4),(0,2,1),(3,4,5)],'snow',root)
    art.box('chimney', (-1.65,-.9,4.05), (.58,.56,1.5), 'rock', root, .055)
    art.box('chimney snow lip', (-1.65,-.9,4.84), (.7,.66,.16), 'snow', root, .06)
    art.box('resort orange sign', (0,2.46,3.01), (1.5,.10,.31), 'orange', root, .025)
    for x in [-.49, 0, .49]:
        art.box('sign mountain stripe', (x,2.52,3.01), (.075,.016,.20), 'white', root, .004, rotation=(0,.33,0))
    return {'title': 'WHITEOUT Summit Lodge', 'limitations': ['Exterior-only building; no interior or collision mesh.']}


def build(ctx):
    art = Art(ctx)
    description = {'rider': rider, 'pine': pine, 'rock': rock, 'flag': flag, 'lodge': lodge}[ctx.profile['subject']](art)
    for obj in list(bpy.context.scene.objects):
        if obj.type == 'MESH':
            bpy.ops.object.select_all(action='DESELECT')
            obj.select_set(True)
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return description
