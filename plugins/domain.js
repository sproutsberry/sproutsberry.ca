import { promises as fs } from "node:fs"
import path from "node:path"

export default function(eleventyConfig, pluginOptions) {
	const file = path.join(eleventyConfig.dir.output, ".domains")
	fs.writeFile(file, pluginOptions.domains.join("\n"))
}