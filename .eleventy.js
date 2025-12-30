import path from "node:path"
import { promises as fs } from "node:fs"
import process from "node:process"
import { HtmlBasePlugin, RenderPlugin } from "@11ty/eleventy"
import { VentoPlugin } from "eleventy-plugin-vento"
import { eleventyImageTransformPlugin } from "@11ty/eleventy-img"
import eleventyIconsPlugin from 'eleventy-plugin-icons'
import { minify as minifyHTML } from "html-minifier-next"
import yaml from "js-yaml"
import * as sass from "sass"
import { Recipe } from "@tmlmt/cooklang-parser"
import moment from "moment"
import { titleCase } from "title-case"
import * as esbuild from "esbuild"

const mode = process.env.MODE
const minify = mode === "build"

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

export default function(eleventyConfig) {
	eleventyConfig.setInputDirectory("src")
	eleventyConfig.setLayoutsDirectory("_includes/layout")
	eleventyConfig.setDataDirectory("_data")
	eleventyConfig.setHtmlTemplateEngine("vto")
	eleventyConfig.setMarkdownTemplateEngine("vto")

	// Plugins
	eleventyConfig.addPlugin(HtmlBasePlugin)
	eleventyConfig.addPlugin(RenderPlugin)
	eleventyConfig.addPlugin(eleventyImageTransformPlugin, {
		formats: [ "auto" ],
	})
	eleventyConfig.addPlugin(eleventyIconsPlugin, {
		icon: {
			class: (name, source) => `icon icon-${name} icon-source-${source}`,
			attributes: {
				"aria-hidden": "true",
			},
		},
		sources: [
			{ name: "logo", path: "node_modules/simple-icons/icons" },
			{ name: "lucide", path: "node_modules/lucide-static/icons" },
		],
	})
	eleventyConfig.addPlugin(VentoPlugin, { autotrim: true })

	// Minify
	if (minify) {
		eleventyConfig.addTransform("minify", async function(content) {
			if (content && this.page.outputPath) {
				const parsed = path.parse(this.page.outputPath)

				if (parsed.ext === ".html") {
					return await minifyHTML(content, {
						collapseWhitespace: true,
						minifyJS: async (text, inline) => {
							if (!inline) {
								return (await esbuild.transform(text, {
									loader: "js",
									minify: true,
								})).code
							}
						},
					})
				}

				if (parsed.ext === ".css"){
					return (await esbuild.transform(content, {
						loader: "css",
						minify: true,
					})).code
				}
			}

			return content
		})
	}

	// YAML
	eleventyConfig.addTemplateFormats("yaml")
	eleventyConfig.addExtension("yaml", {
		getData: async function(inputPath) {
			const content = await fs.readFile(inputPath, "utf-8")
			return yaml.load(content)
		},
		compile: async (inputContent) => {
			return async () => inputContent
		},
	})
	
	// Sass
	eleventyConfig.addTemplateFormats("scss");
	eleventyConfig.addExtension("scss", {
		outputFileExtension: "css",
		compile: async function(inputContent, inputPath) {
			const parsed = path.parse(inputPath)
			if (parsed.name !== "style") return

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

	// esbuild
	eleventyConfig.addTemplateFormats("js");
	eleventyConfig.addExtension("js", {
		outputFileExtension: "js",
		compile: async function(inputContent, inputPath) {
			const parsed = path.parse(inputPath)
			if (parsed.name !== "script") return

			const build = await esbuild.build({
				format: "esm",
				write: false,
				bundle: true,
				metafile: true,
				minify,
				stdin: {
					contents: inputContent,
					sourcefile: parsed.base,
					resolveDir: parsed.dir,
					loader: "ts",
				},
			})

			this.addDependencies(Object.keys(build.metafile.inputs))

			return async () => {
				return build.outputFiles[0].text
			}
		}
	})

	// Cooklang
	eleventyConfig.addTemplateFormats("cook")
	eleventyConfig.addExtension("cook", {
		getData: async (inputPath) => {
			const content = await fs.readFile(inputPath, "utf-8")
			return {
				layout: "recipe",
				...parseCooklang(content),
			}
		},
		compile: async (inputContent) => {
			return async () => inputContent
		},
	})

	// Assets
	eleventyConfig.addPassthroughCopy({ "src/assets": "assets" })

	// Fonts
	;([
		"@fontsource/schoolbell",
		"@fontsource/comic-neue",
	]).forEach(font => {
		const source = `node_modules/${font}/files`
		const destination = "style/files" // fontsource CSS files link to ./files, so we need to make sure it's there
		eleventyConfig.addPassthroughCopy({ [source]: destination })
	});

	// Shortcodes
	eleventyConfig.addShortcode("log", console.log)

	// Filters
	eleventyConfig.addFilter("prettyDateTime", date => moment(date).format("MMMM Do, YYYY @ h:mm:ss A"))
	eleventyConfig.addFilter("prettyDate", date => moment(date).format("MMMM Do, YYYY"))
	eleventyConfig.addFilter("prettyTime", date => moment(date).format("h:mm:ss A"))
	eleventyConfig.addFilter("isoDate", date => date.toISOString())
	eleventyConfig.addFilter("startsWith", (string, value) => string.startsWith(value))
	eleventyConfig.addFilter("titleCase", titleCase)
	eleventyConfig.addFilter("log", console.log)
}