import { promises as fs } from "node:fs"
import process from "node:process"
import path from "node:path"

export default function(eleventyConfig, pluginOptions) {
	eleventyConfig.on("eleventy.after", () => {
		const file = path.join(process.env.ELEVENTY_ROOT, eleventyConfig.dir.output, ".domains")
		fs.writeFile(file, pluginOptions.domains.join("\n"))
	})
}