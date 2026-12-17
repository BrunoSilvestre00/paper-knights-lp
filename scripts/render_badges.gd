extends SceneTree
## Renders each realm badge with its metal frame, exactly as the game draws it on the stage card.
## Run from the game folder (needs a window, not --headless):
## godot --path . --script <this file> -- <output folder>


func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	var catalog: GDScript = load("res://resources/stages/stage_catalog.gd")
	var out: String = OS.get_cmdline_user_args()[0]
	var viewport := SubViewport.new()
	viewport.transparent_bg = true
	viewport.size = Vector2i(388, 417)
	viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(viewport)
	for id: StringName in catalog.normal_stage_ids():
		var stage: Resource = catalog.get_stage(id)
		var badge: Control = load("res://ui/components/medal_badge.gd").new()
		badge.texture = stage.badge_texture
		badge.set_border_tint(stage.theme_color)
		viewport.add_child(badge)
		badge.size = Vector2(viewport.size)
		for frame in 3:
			await process_frame
		await RenderingServer.frame_post_draw
		var image := viewport.get_texture().get_image()
		image.save_png(out.path_join("%s.png" % id))
		badge.free()
	quit()
