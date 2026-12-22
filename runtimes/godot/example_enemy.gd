# An enemy for Godot 4 that runs an exported monster. Change it to fit your game.
# Put goblinc.gd and the monster file (here grub.gd) next to it.
# This file is checked for syntax only. It has not been run in Godot 4.
extends CharacterBody2D

const Goblinc = preload("goblinc.gd")
const Monster = preload("grub.gd")
const TILE = 32.0 # pixels in one tile

@export var player: Node2D
var brain = Goblinc.new(Monster.TREE, randi())
var health = Monster.HEALTH
var was_hit = false
@onready var home = global_position

func hurt(damage):
	health -= damage
	was_hit = true
	if health <= 0:
		queue_free()

func _physics_process(delta):
	brain.x = global_position.x / TILE
	brain.y = global_position.y / TILE
	brain.home_x = home.x / TILE
	brain.home_y = home.y / TILE
	brain.player_x = player.global_position.x / TILE
	brain.player_y = player.global_position.y / TILE
	brain.player_facing = player.global_rotation
	brain.health = 100.0 * health / Monster.HEALTH
	brain.hit = was_hit
	was_hit = false
	# The ray must only hit walls, so give them their own collision layer. Here that is layer 1.
	var ray = PhysicsRayQueryParameters2D.create(global_position, player.global_position, 1)
	brain.can_see = get_world_2d().direct_space_state.intersect_ray(ray).is_empty()
	# If the monster uses ally_within or hide, fill brain.allies and brain.cover too.

	brain.tick(delta)

	velocity = Vector2(brain.vx, brain.vy) * TILE
	move_and_slide()
	health = min(Monster.HEALTH, health + brain.heal / 100.0 * Monster.HEALTH)
	for e in brain.events:
		match e.type:
			"strike", "burst":
				if global_position.distance_to(player.global_position) <= e.reach * TILE:
					player.hurt(e.damage) # your own function
				if e.type == "burst":
					queue_free()
			"shoot":
				pass # spawn your bullet, heading Vector2(e.dx, e.dy) at e.speed * TILE
			"say":
				print(e.text)
