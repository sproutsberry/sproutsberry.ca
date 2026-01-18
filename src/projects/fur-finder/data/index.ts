import canfur from "./canfur.ts"
import howl from "./howl.ts"
import fursuitSupplies from "./fursuit-supplies.ts"
import bigZ from "./big-z.ts"
import mofumofu from "./mofumofu.ts"
import moonfur from "./moonfur.ts"
import miemiefur from "./miemiefur.ts"

export type ProductFlag = "uv" | "stretch" | "tinsel" | string
export type Product = {
	hex: string,
	name: string,
	url: string,
	pile: number | number[],
	id?: string,
	weight?: number,
	flags?: ProductFlag[],
	pantone?: string,
}
type ProductTree = Partial<Product> & { children?: ProductTree[] }

type Joiner<T> = (parent: T, child: T) => T
type Joiners<O> = { [P in keyof O]?: Joiner<O[P]> }

const joiners = {
	name(parent, child) { return child + " " + parent },
	url(parent, child) { return parent + child },
	flags(parent, child) { return [ ...parent, ...child ] },
} as Joiners<Required<ProductTree>>

function recurseTree(data: ProductTree): Product[] {
	if (data.children instanceof Array) {
		return data.children.map(child => {
			const merge: ProductTree = { ...data }
			merge.children = undefined

			let property: keyof ProductTree
			for (property in child) {
				const parentValue = merge[property]
				const childValue = child[property]
				const joiner = joiners[property] as Joiner<ProductTree[typeof property]>

				// i can't figure this one out
				(merge as any)[property] = parentValue && joiner ? joiner(parentValue, childValue) : childValue
			}

			return recurseTree(merge)
		}).flat()
	} else {
		return [ data as Product ]
	}
}

export type Supplier = {
	id: string,
	name: string,
	country: string,
	url: string,
	note?: string,
	disabled?: boolean,
	data: ProductTree | ProductTree[],
}

const suppliers: Supplier[] = [
	canfur,
	howl,
	fursuitSupplies,
	bigZ,
	mofumofu,
	moonfur,
	miemiefur,
]

export default suppliers.map(supplier => {
	let data = supplier.data
	if (data instanceof Array) data = { children: data }

	return {
		...supplier,
		products: recurseTree(data),
	}
})