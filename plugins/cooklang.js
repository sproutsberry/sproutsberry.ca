import { Recipe } from "npm:@tmlmt/cooklang-parser"

export default function(options) {
	return (site) => {
		site.loadPages([ ".cook" ], async path => {
			const content = await Deno.readTextFile(path);
			return {
				layout: options.layout,
				recipe: new Recipe(content),
			}
		})
	}
}