import path from "node:path"
import fs from "node:fs"
import sass from "sass"
import moment from "moment"

const fontPackages = [
	"@fontsource/schoolbell",
	"@fontsource/comic-neue",
]

export default function(eleventyConfig) {
	eleventyConfig.setInputDirectory("src")
	eleventyConfig.setLayoutsDirectory("layout")
	eleventyConfig.setDataDirectory("data")

	// Sass
	eleventyConfig.addTemplateFormats("scss");
	eleventyConfig.addExtension("scss", {
		outputFileExtension: "css",
		compile: async function(inputContent, inputPath) {
			const parsed = path.parse(inputPath)
			if (parsed.name !== "main") return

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

	// Assets
	eleventyConfig.addPassthroughCopy({ "src/assets": "assets" })

	// Fonts
	fontPackages.forEach(font => {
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