extends SceneTree
# The GDScript half of the comparison. See ../cases.ts.
# The test copies this next to the runtime, the exported monsters and cases.gd.

const Goblinc = preload("res://goblinc.gd")
const Cases = preload("res://cases.gd")

func n(v):
	return "%.5f" % v

func _init():
	for c in Cases.CASES:
		var b = Goblinc.new(load("res://" + c[1]).TREE, 42)
		for row in c[2]:
			var v = []
			for w in row.split(" "):
				v.append(w.to_float())
			b.x = v[0]
			b.y = v[1]
			b.home_x = v[2]
			b.home_y = v[3]
			b.player_x = v[4]
			b.player_y = v[5]
			b.player_facing = v[6]
			b.can_see = v[7] == 1.0
			b.health = v[8]
			b.hit = v[9] == 1.0
			var at = 10
			var lists = []
			for _i in range(2):
				var spots = []
				for k in range(int(v[at])):
					spots.append([v[at + 1 + k * 2], v[at + 2 + k * 2]])
				at += 1 + spots.size() * 2
				lists.append(spots)
			b.allies = lists[0]
			b.cover = lists[1]
			b.tick(0.05)
			var line = c[0] + " " + str(b.rule) + " " + ("-" if b.doing == "" else b.doing) + " " + n(b.vx) + " " + n(b.vy) + " " + n(b.facing) + " " + n(b.heal)
			for e in b.events:
				if e.type == "say":
					line += " say:" + e.text.replace(" ", "_")
				elif e.type == "shoot":
					line += " shoot:" + n(e.damage) + ":" + n(e.speed) + ":" + n(e.dx) + ":" + n(e.dy)
				else:
					line += " " + e.type + ":" + n(e.damage) + ":" + n(e.reach)
			print(line)
	quit()
