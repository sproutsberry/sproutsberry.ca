import canfur from "./canfur"
import howl from "./howl"
import fursuitSupplies from "./fursuit-supplies"
import mofumofu from "./mofumofu"
import mofumofu2333 from "./mofumofu-2333"
import moonfur from "./moonfur"
import miemiefur from "./miemiefur"
import creativeHandicraft from "./creative-handicraft"

const suppliers = [
	canfur,
	howl,
	fursuitSupplies,
	mofumofu,
	mofumofu2333,
	moonfur,
	miemiefur,
	creativeHandicraft,
]

const joiners = {
	name(parent, child) { return child + " " + parent },
	url(parent, child) { return parent + child },
}

function recurseTree(data) {
	if (data.children) {
		return data.children.map(child => {
			const merge = { ...data }
			merge.children = undefined

			for (const property in child) {
				const joiner = joiners[property]
				const parentValue = merge[property]
				const childValue = child[property]

				merge[property] = parentValue && joiner ? joiner(parentValue, childValue) : childValue
			}

			return recurseTree(merge)
		}).flat()
	} else if (data instanceof Array) {
		return recurseTree({ children: data })
	} else {
		return data
	}
}

export default suppliers.map(supplier => {
	return {
		...supplier,
		products: recurseTree(supplier.data),
	}
})