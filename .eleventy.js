import path from "node:path"
import { HtmlBasePlugin, RenderPlugin } from "@11ty/eleventy";
import * as sass from "sass"
import moment from "moment"
import { Recipe } from "@tmlmt/cooklang-parser"

function flagsAsAttributes(flags) {
	return Object.fromEntries(flags.map(flag => [ flag, true ]))
}

export default function(eleventyConfig) {
	eleventyConfig.setInputDirectory("src")
	eleventyConfig.setLayoutsDirectory("layout")
	eleventyConfig.setDataDirectory("data")

	// Plugins
	eleventyConfig.addPlugin(HtmlBasePlugin)
	eleventyConfig.addPlugin(RenderPlugin)
	
	// Sass
	eleventyConfig.addTemplateFormats("scss");
	eleventyConfig.addExtension("scss", {
		outputFileExtension: "css",
		compile: async function(inputContent, inputPath) {
			const parsed = path.parse(inputPath)
			//if (parsed.name !== "main") return

			const result = sass.compileString(inputContent, {
				loadPaths: [ parsed.dir || ".", "node_modules" ],
				sourceMap: false,
			})

			this.addDependencies(inputPath, result.loadedUrls)

			return async () => {
				return result.css
			}
		}
	})

	// Data Files
	eleventyConfig.setDataFileSuffixes(["", ".data"])
	eleventyConfig.addDataExtension("cook", inputContent => {
		let { metadata, timers, ingredients, cookware, sections } = new Recipe(inputContent)

		ingredients = ingredients.map(item => ({ ...item, ...flagsAsAttributes(item.flags) }))
		cookware = cookware.map(item => ({ ...item, ...flagsAsAttributes(item.flags) }))

		for (const section of sections) {
			for (const part of section.content) {
				if (part.type === "step") {
					part.items = part.items.map(item => {
						const type = item.type

						let value
						switch (type) {
							case "text":
								value = item.value
								break
							case "ingredient":
								value = ingredients[item.index]
								break
							case "cookware":
								value = cookware[item.index]
								break
							case "timer":
								value = timers[item.index]
								break
						}

						let quantity
						if (item.quantityPartIndex) quantity = value.quantityParts[item.quantityPartIndex]

						return { type, value, quantity }
					})
				}
			}
		}
		
		return {
			...metadata,
			recipe: {
				timers,
				ingredients,
				cookware,
				sections,
			},
		}
	})

	// Assets
	eleventyConfig.addPassthroughCopy({ "src/assets": "assets" })

	// Fonts
	;([
		"@fontsource/schoolbell",
		"@fontsource/comic-neue",
		"@fontsource/material-symbols-rounded",
	]).forEach(font => {
		const source = `node_modules/${font}/files`
		const destination = "style/files" // fontsource CSS files link to ./files, so we need to make sure it's there

		eleventyConfig.addPassthroughCopy({ [source]: destination })
	});

	// Filters
	eleventyConfig.addFilter("prettyDateTime", date => moment(date).format("MMMM Do, YYYY @ h:mm:ss A"))
	eleventyConfig.addFilter("prettyDate", date => moment(date).format("MMMM Do, YYYY"))
	eleventyConfig.addFilter("prettyTime", date => moment(date).format("h:mm:ss A"))
	eleventyConfig.addFilter("isoDate", date => date.toISOString())
}