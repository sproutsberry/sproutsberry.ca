import * as caseAnything from "jsr:@mesqueeb/case-anything"

export default function() {
	return (site) => {
		Object.entries(caseAnything).forEach(([ name, toCase ]) => site.filter(name, toCase))
	}
}