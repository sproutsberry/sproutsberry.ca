// deno-lint-ignore-file no-import-prefix
import { createSlice, configureStore, Action } from "npm:@reduxjs/toolkit@2.11.2"
import convert, { RGB, HSV, LAB } from "npm:color-convert@3.1.3"
import data, { Supplier, Product, ProductFlag } from "./data/index.ts"

const PRODUCT_FLAG_NAMES = {
	uv: "UV",
	stretch: "Stretch",
	tinsel: "Tinsel",
} as { [flag in ProductFlag]: string }

// Helpers

function clamp(value: number, min: number, max: number): number {
	return Math.min(Math.max(value, min), max)
}

function squaredEuclideanDistance(a: LAB, b: LAB) {
	return (
		((a[0] - b[0]) ** 2) +
		((a[1] - b[1]) ** 2) +
		((a[2] - b[2]) ** 2)
	)
}

function flagEmoji(countryCode: string) {
	const codePoints = countryCode.toUpperCase().split("").map(character => 127397 + character.charCodeAt(0))
	return String.fromCodePoint(...codePoints)
}

type Range = { min: number | null, max: number | null }
function checkRange(value: number | number[], range: Range ) {
	if (value instanceof Array) {
		for (const subValue of value) {
			if (checkRange(subValue, range)) return true
		}
		return false
	} else {
		if (range.min && value < range.min) return false
		if (range.max && value > range.max) return false
		return true
	}
}

function onRelativePointer(element: HTMLElement, handler: (x: number, y: number) => void) {
	const onEvent = (event: PointerEvent) => {
		const rect = element.getBoundingClientRect()
		handler(
			clamp((event.clientX - rect.left) / rect.width, 0, 1),
			clamp((event.clientY - rect.top) / rect.height, 0, 1)
		)
	}

	element.addEventListener("pointerdown", event => {
		if (event.button === 0) {
			element.setPointerCapture(event.pointerId)
			onEvent(event)
		}
	})
	element.addEventListener("pointermove", event => {
		if (element.hasPointerCapture(event.pointerId)) onEvent(event)
	})
}

// State

type State = {
	hsv: HSV,
	pile: Range,
	weight: Range,
	suppliers: { [id: string]: boolean },
}

function getStateFromParams(params: URLSearchParams): Partial<State> {
	const state: Partial<State> = {}

	for (const [ key, value ] of params) {
		switch (key) {
			case "color": {
				state.hsv = convert.hex.hsv.raw(value)
				break
			}
			case "pile":
			case "weight": {
				const [ min, max ] = value.split(",").map(value => {
					const number = parseInt(value)
					return Number.isNaN(number) ? null : number
				})
				state[key] = { min, max }
				break
			}
			case "suppliers": {
				state.suppliers = {
					...Object.fromEntries(data.map(supplier => [ supplier.id, false ])),
					...Object.fromEntries(value.split(",").filter(id => data.find(supplier => supplier.id === id)).map(id => [ id, true ])),
				}
				break
			}
		}
	}

	return state
}

function getParamsFromState(state: State) {
	const { hsv, pile, weight, suppliers } = state
	const params = new URLSearchParams()

	params.append("color", convert.hsv.hex(hsv))

	if (pile.min !== null || pile.max !== null)
		params.append("pile", [ pile.min, pile.max ].map(value => value !== null ? value : "").join(","))

	if (weight.min !== null || weight.max !== null)
		params.append("weight", [ weight.min, weight.max ].map(value => value !== null ? value : "").join(","))

	if (Object.values(suppliers).includes(false))
		params.append("suppliers", Object.keys(suppliers).filter(id => suppliers[id]).join(","))

	return params
}

const slice = createSlice({
	name: "picker",
	initialState: {
		hsv: [ 0, 50, 50 ],
		pile: { min: null, max: null },
		weight: { min: null, max: null },
		suppliers: Object.fromEntries(data.map(supplier => [ supplier.id, supplier.default ])),
		...getStateFromParams(new URLSearchParams(window.location.search)),
	} as State,
	reducers: {
		refresh() {},
		setHSVPartial(state, { payload: { hue, saturation, value } }) {
			if (hue !== undefined) state.hsv[0] = hue
			if (saturation !== undefined) state.hsv[1] = saturation
			if (value !== undefined) state.hsv[2] = value
		},
		setHSV(state, { payload: hsv }) { state.hsv = hsv },
		setPile(state, { payload: range }) { Object.assign(state.pile, range) },
		setWeight(state, { payload: range }) { Object.assign(state.weight, range) },
		setSuppliers(state, { payload: suppliers }) { Object.assign(state.suppliers, suppliers) },
	},
})

const store = configureStore({ reducer: slice.reducer })

function createStoreInput(
	element: HTMLInputElement,
	getter: (state: State) => any,
	setter: (value: string) => Action | void
) {
	store.subscribe(() => {
		const state = store.getState()
		if (document.activeElement !== element) {
			element.value = getter(state).toString()
		}
	})

	element.addEventListener("focusin", () => element.select())
	element.addEventListener("focusout", () => store.dispatch(slice.actions.refresh()))
	element.addEventListener("input", () => {
		const action = setter(element.value)
		if (action) store.dispatch(action)
	})
}

function createStoreRangeInput(
	element: HTMLElement,
	getter: (state: State) => Range,
	setter: (range: Partial<Range>) => Action
) {
	const minElement = document.getElementById(`${element.id}-min`)! as HTMLInputElement
	const maxElement = document.getElementById(`${element.id}-max`)! as HTMLInputElement
	const clearElement = document.getElementById(`${element.id}-clear`)

	store.subscribe(() => {
		const range = getter(store.getState())

		if (range.min !== null || range.max !== null) {
			element.classList.add("active")
		} else {
			element.classList.remove("active")
		}
	})

	createStoreInput(
		minElement,
		state => getter(state).min ?? "",
		value => {
			return setter({ min: value !== "" ? parseInt(value) : null })
		}
	)

	createStoreInput(
		maxElement,
		state => getter(state).max ?? "",
		value => {
			return setter({ max: value !== "" ? parseInt(value) : null })
		}
	)

	if (clearElement) clearElement.addEventListener("click", event => {
		event.preventDefault()
		store.dispatch(setter({ min: null, max: null }))
	})
}

// Results

type CacheProduct = { product: Product, lab: LAB }
type CacheSupplier = { supplier: Supplier, products: CacheProduct[] }
const computedCache: CacheSupplier[] = data.map(supplier => {
	return {
		supplier: supplier,
		products: supplier.products.map(product => {
			return {
				product,
				lab: convert.hex.lab.raw(product.hex),
			}
		}),
	}
})

type Result = { supplier: Supplier, product: Product, distance: number }
function getResults(state: State, count: number): Result[] {
	const { hsv, pile, weight, suppliers } = state
	const lab = convert.hsv.lab.raw(hsv)

	const filterResults: Result[] = []
	for (const { supplier, products } of computedCache) {
		if (!suppliers[supplier.id]) continue

		for (const { product, lab: productLab } of products) {
			if (product.pile && !checkRange(product.pile, pile)) continue
			if (weight.min !== null || weight.max !== null) {
				if (!product.weight) continue
				if (!checkRange(product.weight, weight)) continue
			}

			filterResults.push({
				supplier, product,
				distance: squaredEuclideanDistance(lab, productLab),
			})
		}
	}

	const sortResults: Result[] = []
	while (sortResults.length < count && filterResults.length !== 0) {
		let bestResult: Result | undefined
		let bestResultIndex: number | undefined

		for (let index = 0; index < filterResults.length; index++) {
			const result = filterResults[index]
			if (!bestResult || result.distance < bestResult.distance) {
				bestResult = result
				bestResultIndex = index
			}
		}

		sortResults.push(bestResult!)
		filterResults.splice(bestResultIndex!, 1)
	}

	return sortResults
}

const maxLABDistance = squaredEuclideanDistance(
	// https://github.com/Qix-/color-convert#color-space-scales
	[ 0, -86, -108 ],
	[ 100, 98, 94 ]
)
const resultsElement = document.getElementById("results")!
store.subscribe(() => {
	const results = getResults(store.getState(), 4)

	resultsElement.innerHTML = results.map(({ supplier, product, distance }) => {
		const fields = []
		if (product.id) fields.push(product.id)
		if (product.pile instanceof Array) {
			fields.push(product.pile.map(value => value + "mm").join(", "))
		} else {
			fields.push(product.pile + "mm")
		}
		if (product.weight) fields.push(product.weight + "gsm")
		if (product.pantone) fields.push(product.pantone)
		if (product.flags) product.flags.forEach(flag => fields.push(PRODUCT_FLAG_NAMES[flag]))
		
		const match = 1 - Math.sqrt(distance) / Math.sqrt(maxLABDistance)

		return `
			<div class="result" style="--color: ${product.hex}">
				<span class="result-product">
					<a href="${product.url}" target="_blank">${product.name}</a>
					<span class="result-product-supplier">${supplier.name} ${flagEmoji(supplier.country)}</span>
				</span>
				<div class="result-data">
					${fields.map(text => `<span class="field">${text}</span>`).join(`<span class="separator">•</span>`)}
				</div>
				<span class="result-match">${(match*100).toFixed(1)}%</span>
			</div>
		`
	}).join("")
})

// Color Picker

const pickerElement = document.getElementById("picker")!
store.subscribe(() => {
	const { hsv: [ hue, saturation, value ] } = store.getState()
	pickerElement.style = `--hue: ${hue}; --saturation: ${saturation}; --value: ${value}`
})

onRelativePointer(document.getElementById("map-saturation-value")!, (x, y) => {
	store.dispatch(slice.actions.setHSVPartial({
		saturation: x*100,
		value: (1-y)*100,
	}))
})

onRelativePointer(document.getElementById("map-hue")!, (_x, y) => {
	store.dispatch(slice.actions.setHSVPartial({
		hue: y*360,
	}))
})

// Color Details

const currentColorElement = document.getElementById("current-color")!
store.subscribe(() => {
	const { hsv } = store.getState()
	currentColorElement.style = `--color: #${convert.hsv.hex(hsv)}`
})

createStoreInput(
	document.getElementById("hex")! as HTMLInputElement,
	state => "#" + convert.hsv.hex(state.hsv),
	value => slice.actions.setHSV(convert.hex.hsv.raw(value))
)

const hsvElements = [ "hue", "saturation", "value" ].map(id => document.getElementById(id)! as HTMLInputElement)
for (const index in hsvElements) {
	const element = hsvElements[index]
	const min = parseInt(element.min)
	const max = parseInt(element.max)
	createStoreInput(
		element,
		state => Math.round(state.hsv[index]),
		value => {
			if (value !== "") return slice.actions.setHSVPartial({ [element.id]: clamp(parseInt(value), min, max) })
		}
	)
}

const rgbElements = [ "red", "green", "blue" ].map(id => document.getElementById(id)! as HTMLInputElement)
for (const index in rgbElements) {
	const element = rgbElements[index]
	createStoreInput(
		element,
		state => convert.hsv.rgb(state.hsv)[index],
		() => {
			const rgb = rgbElements.map(element => clamp(parseInt(element.value), 0, 255)) as RGB
			if (!rgb.includes(NaN)) return slice.actions.setHSV(convert.rgb.hsv.raw(rgb))
		}
	)
}

// Filters

createStoreRangeInput(
	document.getElementById("pile")!,
	state => state.pile,
	range => slice.actions.setPile(range)
)

createStoreRangeInput(
	document.getElementById("weight")!,
	state => state.weight,
	range => slice.actions.setWeight(range)
)

const destinationElement = document.getElementById("destination")! as HTMLSelectElement
destinationElement.addEventListener("change", () => {
	const value = destinationElement.value
	const countries = value.split(",")

	store.dispatch(slice.actions.setSuppliers(
		value
		? Object.fromEntries(data.map(supplier => [ supplier.id, countries.includes(supplier.country) ]))
		: Object.fromEntries(data.map(supplier => [ supplier.id, true ]))
	))
})

const suppliersElement = document.getElementById("suppliers")!
suppliersElement.innerHTML = data.map(({ id, name, country, note }) => {
	return `
		<div class="${ note ? "note" : "" }">
			<input type="checkbox" id="${id}">
			<label for="${id}">
				<span class="name">${name}</span>
				${flagEmoji(country)}
				${note ? `<span class="info top">${note}</span>` : ""}
			</label>
		</div>
	`
}).join("")
for (const supplier of data) {
	const checkboxElement = document.getElementById(supplier.id)! as HTMLInputElement
	checkboxElement.checked = supplier.default
	checkboxElement.addEventListener("change", () => {
		destinationElement.value = ""
		store.dispatch(slice.actions.setSuppliers({ [supplier.id]: checkboxElement.checked }))
	})
}
store.subscribe(() => {
	const { suppliers } = store.getState()
	for (const id in suppliers) {
		const checkboxElement = document.getElementById(id)! as HTMLInputElement
		checkboxElement.checked = suppliers[id]
	}
})

// Copy

const copyElement = document.getElementById("copy")!
copyElement.addEventListener("click", event => {
	event.preventDefault()
	const { origin, pathname } = window.location
	const params = getParamsFromState(store.getState())
	navigator.clipboard.writeText(origin + pathname + "?" + params.toString())
})

// Init

store.dispatch(slice.actions.refresh())
document.getElementById("finder")!.style.display = ""
document.getElementById("finder-loading")!.remove()