import { Recipe } from "@tmlmt/cooklang-parser"
import { promises as fs } from "node:fs"

function flagsAsAttributes(flags) {
	return Object.fromEntries(flags.map(flag => [ flag, true ]))
}

function parseCooklang(content) {
	let { metadata, timers, ingredients, cookware, sections } = new Recipe(content)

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
		ingredients,
		cookware,
		timers,
		sections,
		...metadata,
	}
}

export default function(eleventyConfig, pluginOptions) {
	eleventyConfig.addTemplateFormats("cook")
	eleventyConfig.addExtension("cook", {
		getData: async (inputPath) => {
			const content = await fs.readFile(inputPath, "utf-8")
			return {
				layout: pluginOptions.layout,
				...parseCooklang(content),
			}
		},
		compile: async (inputContent) => {
			return async () => inputContent
		},
	})
}