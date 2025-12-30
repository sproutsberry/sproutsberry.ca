import path from "node:path"
import { minify as minifyHTML } from "html-minifier-next"
import * as esbuild from "esbuild"

export default function(eleventyConfig) {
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