# Goblinc runtime for Godot. Runs the TREE from an exported monster file.
#
# It never touches the scene: fill in the senses, call tick(delta), then use vx, vy and events.
# See example_enemy.gd. Works in tiles and seconds, so divide pixels by your tile size.
# Written in the GDScript that Godot 3.5 and 4 share. Same code as src/brain.ts.

const FAIL = 0
const DONE = 1
const BUSY = 2
const NEVER = -1000000000.0

# Senses: set these before every tick.
var x = 0.0
var y = 0.0
var home_x = 0.0
var home_y = 0.0
var player_x = 0.0
var player_y = 0.0
var player_facing = 0.0 # radians, 0 points along +x
var can_see = true # nothing solid stands between the two
var health = 100.0 # 0 to 100
var hit = false # was hit since the last tick
var allies = [] # [[x, y], ...] of living friends
var cover = [] # [[x, y], ...] of places the player cannot see right now

# Answers: read these after every tick.
var vx = 0.0 # tiles per second
var vy = 0.0
var facing = 0.0 # radians
var heal = 0.0 # health to add now, in percent
var events = [] # {type = "strike", damage, reach}, "shoot" {damage, speed, dx, dy}, "burst" {damage, reach}, "say" {text}
var rule = -1 # which rule is acting, or -1
var doing = "" # which action it is on

var _root
var _seed = 1
var _time = 0.0
var _dt = 0.0
var _last_hit = NEVER
var _seen = false
var _seen_at = NEVER
var _seen_x = 0.0
var _seen_y = 0.0
var _dx = 0.0
var _dy = 0.0
var _dist = 0.0

func _init(tree, seed_value = 1):
	_seed = int(max(1, int(seed_value) % 2147483647))
	_root = _build(tree)

func tick(delta):
	_dt = float(delta)
	vx = 0.0
	vy = 0.0
	heal = 0.0
	events = []
	rule = -1
	doing = ""
	_dx = player_x - x
	_dy = player_y - y
	_dist = sqrt(_dx * _dx + _dy * _dy)
	if hit:
		_last_hit = _time
	_run(_root)
	_time += _dt

func _build(t):
	var kids = []
	for k in t[2]:
		kids.append(_build(k))
	return {"type": t[0], "p": t[1], "kids": kids, "at": 0, "on": false, "t": 0.0, "tx": 0.0, "ty": 0.0, "until": 0.0, "leg": 0, "hit": false, "last": NEVER}

func _stop(n):
	n.at = 0
	n.on = false
	n.t = 0.0
	for k in n.kids:
		_stop(k)

func _run(n):
	match n.type:
		"selector":
			for i in range(n.kids.size()):
				var r = _run(n.kids[i])
				if r == FAIL:
					continue
				for j in range(i + 1, n.kids.size()):
					_stop(n.kids[j])
				rule = i
				return r
			return FAIL
		"reactive":
			for k in n.kids:
				var r = _run(k)
				if r == DONE:
					continue
				if r == FAIL:
					_stop(n)
				return r
			return DONE
		"sequence":
			while n.at < n.kids.size():
				var r = _run(n.kids[n.at])
				if r == BUSY:
					return BUSY
				if r == FAIL:
					_stop(n)
					return FAIL
				n.at += 1
			n.at = 0
			return DONE
		"not":
			return FAIL if _run(n.kids[0]) == DONE else DONE
		"every":
			if _time - n.last < n.p.seconds:
				return FAIL
			n.last = _time
			return DONE
		"sees_player", "lost_player", "player_within", "player_watching", "health_below", "was_hit", "far_from_home", "ally_within":
			return DONE if _check(n) else FAIL
	if not n.on:
		n.on = true
		n.t = 0.0
		n.hit = false
		n.until = 0.0
		n.tx = x
		n.ty = y
	doing = n.type
	var result = _act(n)
	if result == BUSY:
		n.t += _dt
	else:
		n.on = false
	return result

func _check(n):
	var p = n.p
	match n.type:
		"sees_player":
			if not can_see or _dist > p.range:
				return false
			if p.cone < 360.0 and _turn(facing, atan2(_dy, _dx)) > p.cone * PI / 360.0:
				return false
			_seen = true
			_seen_at = _time
			_seen_x = player_x
			_seen_y = player_y
			return true
		"lost_player":
			return _seen and _time > _seen_at and _time - _seen_at <= p.seconds
		"player_within":
			return _dist <= p.range
		"player_watching":
			return can_see and _turn(player_facing, atan2(-_dy, -_dx)) <= p.cone * PI / 360.0
		"health_below":
			return health < p.percent
		"was_hit":
			return _time - _last_hit <= p.seconds
		"far_from_home":
			return _length(home_x - x, home_y - y) > p.range
		"ally_within":
			for a in allies:
				if _length(a[0] - x, a[1] - y) <= p.range:
					return true
			return false
	return false

func _act(n):
	var p = n.p
	match n.type:
		"wander":
			if n.t == 0.0 or _length(n.tx - x, n.ty - y) < 0.2 or _time > n.until + 4.0:
				var a = _random() * 2.0 * PI
				var r = sqrt(_random()) * p.radius
				n.tx = home_x + cos(a) * r
				n.ty = home_y + sin(a) * r
				n.until = _time + 0.3 + _random() * 0.9
			if _time >= n.until:
				_move_to(n.tx, n.ty, p.speed)
			return BUSY
		"patrol":
			if n.t == 0.0:
				n.until = _time
			var cx = home_x + (p.radius if n.leg == 1 or n.leg == 2 else -p.radius)
			var cy = home_y + (p.radius if n.leg >= 2 else -p.radius)
			if _move_to(cx, cy, p.speed) < 0.2 or _time > n.until + 6.0:
				n.leg = (n.leg + 1) % 4
				n.until = _time
			return BUSY
		"chase":
			if _dist <= p.reach:
				_look()
				return DONE
			_move(_dx, _dy, p.speed)
			return BUSY
		"flee":
			if _dist >= p.range:
				return DONE
			if _dist < 0.000001:
				_move(1.0, 0.0, p.speed)
			else:
				_move(-_dx, -_dy, p.speed)
			return BUSY
		"circle":
			if n.t == 0.0 or _time > n.until:
				n.leg = -1 if _random() < 0.5 else 1
				n.until = _time + 2.0 + _random() * 2.0
			var d = max(_dist, 0.000001)
			var off = max(-1.0, min(1.0, d - p.range))
			_move((-_dy / d) * n.leg + (_dx / d) * off, (_dx / d) * n.leg + (_dy / d) * off, p.speed)
			_look()
			return BUSY
		"search":
			if not _seen:
				return FAIL
			if n.t > 5.0:
				return DONE
			return DONE if _move_to(_seen_x, _seen_y, p.speed) < 0.3 else BUSY
		"go_home":
			return DONE if _move_to(home_x, home_y, p.speed) < 0.3 else BUSY
		"hide":
			var best = -1
			var near = 1000000000.0
			for i in range(cover.size()):
				var d = _length(cover[i][0] - x, cover[i][1] - y)
				if d < near and _length(cover[i][0] - player_x, cover[i][1] - player_y) >= 1.5:
					near = d
					best = i
			if best < 0:
				return FAIL
			return DONE if _move_to(cover[best][0], cover[best][1], p.speed) < 0.25 else BUSY
		"strike":
			_look()
			if n.t < p.windup:
				return BUSY
			events.append({"type": "strike", "damage": p.damage, "reach": p.reach})
			return DONE
		"shoot":
			_look()
			if n.t < p.windup:
				return BUSY
			var d = max(_dist, 0.000001)
			events.append({"type": "shoot", "damage": p.damage, "speed": p.speed, "dx": _dx / d, "dy": _dy / d})
			return DONE
		"dash":
			if n.t == 0.0 or n.t < p.windup:
				_look()
				n.tx = _dx
				n.ty = _dy
			if n.t < p.windup:
				return BUSY
			if n.t >= p.windup + p.seconds:
				return DONE
			_move(n.tx, n.ty, p.speed)
			if not n.hit and _dist <= 0.9:
				n.hit = true
				events.append({"type": "strike", "damage": p.damage, "reach": 0.9})
			return BUSY
		"burst":
			_look()
			if n.t < p.windup:
				return BUSY
			events.append({"type": "burst", "damage": p.damage, "reach": p.reach})
			return DONE
		"rest":
			if health >= 100.0:
				return DONE
			heal = p.percent * _dt
			return BUSY
		"pause":
			if n.t == 0.0 and p.say != "":
				events.append({"type": "say", "text": p.say})
			return DONE if n.t >= p.seconds else BUSY
	return FAIL

func _look():
	if _dist > 0.000001:
		facing = atan2(_dy, _dx)

func _move(to_x, to_y, speed):
	var l = _length(to_x, to_y)
	if l < 0.000001:
		vx = 0.0
		vy = 0.0
		return
	vx = to_x / l * speed
	vy = to_y / l * speed
	facing = atan2(to_y, to_x)

func _move_to(to_x, to_y, speed):
	var d = _length(to_x - x, to_y - y)
	_move(to_x - x, to_y - y, min(speed, d / max(_dt, 0.000001)))
	return d

func _random():
	_seed = (_seed * 16807) % 2147483647
	return (_seed - 1) / 2147483646.0

func _length(a, b):
	return sqrt(a * a + b * b)

func _turn(a, b):
	var d = fmod(abs(a - b), 2.0 * PI)
	return 2.0 * PI - d if d > PI else d
