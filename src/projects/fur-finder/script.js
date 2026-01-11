// deno-lint-ignore-file no-import-prefix
import { createSlice, configureStore } from "npm:@reduxjs/toolkit@2.11.2"
import space from "npm:color-space@2.3.2"
import parse from "npm:color-parse@2.0.2"
import data from "./data/index.ts"

const RESULT_COUNT = 4
const DESTINATION_COUNTRIES = {
	canada: [ "CA", "CN" ],
	unitedStates: [ "US" ],
	unitedKingdom: [ "UK", "CN" ],
	europeanUnion: [ // https://ec.europa.eu/eurostat/statistics-explained/index.php?title=Glossary:Country_codes
		// Members
		"BE", "BG", "CZ", "DK", "DE", "EE", "IE", "EL", "ES", "FR", "HR", "IT", "CY", "LV", "LT", "LU", "HU", "MT", "NL", "AT", "PL", "PT", "RO", "SI", "SK", "FI", "SE",
		// EFTA
		"IS", "LI", "NO", "CH",
		// As far as I'm aware, ordering from China is pretty normal
		"CN",
	],
	australia: [ "AU", "NZ", "CN" ],
}

// Helpers

function clamp(value, min, max) {
	return Math.min(Math.max(value, min), max)
}

function labDelta(a, b) {
	const dL = a[0] - b[0]
	const da = a[1] - b[1]
	const db = a[2] - b[2]
	return Math.sqrt(dL*dL + da*da + db*db)
}

function toHex(rgb) {
	return "#" + rgb.map(value => Math.round(value).toString(16).padStart(2, "0")).join("")
}

function flagEmoji(countryCode) {
	const codePoints = countryCode.toUpperCase().split("").map(char =>  127397 + char.charCodeAt())
	return String.fromCodePoint(...codePoints)
}

function checkRange(value, range) {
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

// State

function getStateFromParams(params) {
	const state = {}

	for (const [ key, value ] of params) {
		switch (key) {
			case "color": {
				const parsed = parse("#" + value)
				state.hsv = space[parsed.space].hsv(parsed.values)
				break
			}
			case "pile":
			case "weight": {
				const [ min, max ] = value.split(",").map(value => {
					value = parseInt(value)
					return Number.isNaN(value) ? null : value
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

function getParamsFromState(state) {
	const params = new URLSearchParams()
	params.append("color", toHex(space.hsv.rgb(state.hsv)).slice(1))

	if (state.pile.min !== null || state.pile.max !== null)
		params.append("pile", [ state.pile.min, state.pile.max ].map(value => value !== null ? value : "").join(","))

	if (state.weight.min !== null || state.weight.max !== null)
		params.append("weight", [ state.weight.min, state.weight.max ].map(value => value !== null ? value : "").join(","))

	if (Object.values(state.suppliers).includes(false))
		params.append("suppliers", Object.keys(state.suppliers).filter(id => state.suppliers[id]).join(","))

	return params
}

const slice = createSlice({
	name: "options",
	initialState: {
		hsv: [ 0, 50, 50 ],
		pile: { min: null, max: null },
		weight: { min: null, max: null },
		suppliers: Object.fromEntries(data.map(supplier => [ supplier.id, !supplier.disabled ])),
		...getStateFromParams(new URLSearchParams(window.location.search)),
	},
	reducers: {
		refresh() {},
		setHSVComponents(state, { payload: { hue, saturation, value } }) {
			if (hue) state.hsv[0] = clamp(hue, 0, 360)
			if (saturation) state.hsv[1] = clamp(saturation, 0, 100)
			if (value) state.hsv[2] = clamp(value, 0, 100)
		},
		setHSV(state, { payload: hsv }) { state.hsv = hsv },
		setRGB(state, { payload: rgb }) { state.hsv = space.rgb.hsv(rgb) },
		setPileRange(state, { payload: pile }) { Object.assign(state.pile, pile) },
		setWeightRange(state, { payload: weight }) { Object.assign(state.weight, weight) },
		setSuppliers(state, { payload: suppliers }) { Object.assign(state.suppliers, suppliers) },
	},
})

const store = configureStore({ reducer: slice.reducer })

// Results

const maxLabDelta = labDelta(space.lab.min, space.lab.max)

const computedCache = data.map(supplier => {
	return {
		supplier: supplier,
		products: supplier.products.map(product => {
			const rgb = parse(product.hex).values
			const lab = space.rgb.lab(rgb)
			return { product, rgb, lab }
		}),
	}
})

const resultsElement = document.getElementById("results")
store.subscribe(() => {
	const { hsv, pile: pileRange, weight: weightRange, suppliers } = store.getState()
	const lab = space.hsv.lab(hsv)

	const filterResults = []
	for (const { supplier, products } of computedCache) {
		if (!suppliers[supplier.id]) continue

		for (const { product, lab: productLab } of products) {
			if (product.pile && !checkRange(product.pile, pileRange)) continue
			if (weightRange.min !== null || weightRange.max !== null) {
				if (!product.weight) continue
				if (!checkRange(product.weight, weightRange)) continue
			}

			filterResults.push({
				supplier, product, 
				delta: labDelta(lab, productLab),
			})
		}
	}

	const displayResults = []
	while (displayResults.length < RESULT_COUNT && filterResults.length !== 0) {
		let bestResult
		let bestResultIndex

		for (let index = 0; index < filterResults.length; index++) {
			const result = filterResults[index]
			if (!bestResult || result.delta < bestResult.delta) {
				bestResult = result
				bestResultIndex = index
			}
		}

		displayResults.push(bestResult)
		filterResults.splice(bestResultIndex, 1)
	}

	resultsElement.innerHTML = displayResults.map(({ supplier, product, delta }) => {
		const fields = []
		if (product.id) fields.push(product.id)
		if (product.pile instanceof Array) {
			fields.push(product.pile.map(value => value + "mm").join(", "))
		} else {
			fields.push(product.pile + "mm")
		}
		if (product.weight) fields.push(product.weight + "gsm")
		if (product.uv) fields.push("UV")
		if (product.pantone) fields.push(product.pantone)

		return `
			<div class="result" style="--color: ${product.hex}">
				<span class="result-product">
					<a href="${product.url}" target="_blank">${product.name}</a>
					<span class="result-product-supplier">${supplier.name} ${flagEmoji(supplier.country)}</span>
				</span>
				<div class="result-data">
					${fields.map(text => `<span class="field">${text}</span>`).join(`<span class="separator">•</span>`)}
				</div>
				<span class="result-match">${Math.round((1 - delta/maxLabDelta)*100)}%</span>
			</div>
		`
	}).join("")
})

// Color Picker

const pickerElement = document.getElementById("picker")
store.subscribe(() => {
	const { hsv: [ hue, saturation, value ] } = store.getState()
	pickerElement.style = `--hue: ${hue}; --saturation: ${saturation}; --value: ${value}`
})

function registerRelativeClick(element, handler) {
	element.addEventListener("pointerdown", event => {
		const rect = event.target.getBoundingClientRect()
		handler(
			(event.clientX - rect.left) / rect.width,
			(event.clientY - rect.top) / rect.height
		)
	})
}

registerRelativeClick(document.getElementById("map-saturation-value"), (x, y) => {
	store.dispatch(slice.actions.setHSVComponents({
		saturation: x*100,
		value: (1-y)*100,
	}))
})

registerRelativeClick(document.getElementById("map-hue"), (_x, y) => {
	store.dispatch(slice.actions.setHSVComponents({
		hue: y*360,
	}))
})

// Color Details

const currentColorElement = document.getElementById("current-color")
store.subscribe(() => {
	const { hsv } = store.getState()
	const [ red, green, blue ] = space.hsv.rgb(hsv)
	currentColorElement.style = `--color: rgb(${red}, ${green}, ${blue})`
})

function registerInput(element, getter, setter) {
	store.subscribe(() => {
		const state = store.getState()
		if (document.activeElement !== element) {
			element.value = getter(state)
		}
	})

	element.addEventListener("focusin", () => element.select())
	element.addEventListener("focusout", () => store.dispatch(slice.actions.refresh()))
	element.addEventListener("input", () => {
		const action = setter(element.value)
		if (action) store.dispatch(action)
	})
}

registerInput(
	document.getElementById("hex"),
	state => toHex(space.hsv.rgb(state.hsv)),
	value => {
		if (!value.startsWith("#")) value = "#" + value
		const result = parse(value)
		if (result.space === "rgb") return slice.actions.setRGB(result.values)
	}
)

;[ "hue", "saturation", "value" ].forEach((id, index) => {
	registerInput(
		document.getElementById(id),
		state => Math.round(state.hsv[index]),
		value => {
			value = parseInt(value)
			if (value !== "") return slice.actions.setHSVComponents({ [id]: parseInt(value) })
		}
	)
})

;[ "red", "green", "blue" ].forEach((id, index, ids) => {
	const element = document.getElementById(id)
	const elements = ids.map(id => document.getElementById(id))
	registerInput(
		element,
		state => Math.round(space.hsv.rgb(state.hsv)[index]),
		() => {
			const rgb = elements.map(element => clamp(parseInt(element.value), 0, 255))
			if (!rgb.includes(NaN)) return slice.actions.setRGB(rgb)
		}
	)
})

// Filters

;[
	{ id: "pile", action: slice.actions.setPileRange },
	{ id: "weight", action: slice.actions.setWeightRange },
].forEach(({ id, action }) => {
	const element = document.getElementById(id)
	const minElement = document.getElementById(`${id}-min`)
	const maxElement = document.getElementById(`${id}-max`)
	const clearElement = document.getElementById(`${id}-clear`)

	store.subscribe(() => {
		const range = store.getState()[id]

		const activeElement = document.activeElement
		if (activeElement !== minElement && range.min !== null) minElement.value = range.min
		if (activeElement !== maxElement && range.max !== null) maxElement.value = range.max

		if (range.min !== null || range.max !== null) {
			element.classList.add("active")
		} else {
			element.classList.remove("active")
		}
	})

	registerInput(
		minElement,
		state => state[id].min ?? "",
		value => {
			return action({ min: value !== "" ? parseInt(value) : null })
		}
	)

	registerInput(
		maxElement,
		state => state[id].max ?? "",
		value => {
			return action({ max: value !== "" ? parseInt(value) : null })
		}
	)

	clearElement.addEventListener("click", event => {
		event.preventDefault()
		store.dispatch(action({ min: null, max: null }))
	})
})

const destinationElement = document.getElementById("destination")
destinationElement.addEventListener("change", () => {
	const destination = destinationElement.value

	let suppliers
	if (destination) {
		const countries = DESTINATION_COUNTRIES[destination]
		suppliers = Object.fromEntries(data.map(supplier => [ supplier.id, countries.includes(supplier.country) ]))
	} else {
		suppliers = Object.fromEntries(data.map(supplier => [ supplier.id, true ]))
	}

	store.dispatch(slice.actions.setSuppliers(suppliers))
})

const suppliersElement = document.getElementById("suppliers")
suppliersElement.innerHTML = data.map(({ id, name, country, note }) => {
	return `
		<div class="${ note ? "note" : "" }" title="${note ?? ""}">
			<input type="checkbox" id="${id}">
			<label for="${id}">
				<span class="name">${name}</span>
				${flagEmoji(country)}
			</label>
		</div>
	`
}).join("")
for (const { id, disabled } of data) {
	const checkboxElement = document.getElementById(id)
	checkboxElement.checked = !disabled
	checkboxElement.addEventListener("change", () => {
		destinationElement.value = ""
		store.dispatch(slice.actions.setSuppliers({ [id]: checkboxElement.checked }))
	})
}
store.subscribe(() => {
	const { suppliers } = store.getState()
	for (const id in suppliers) {
		const checkboxElement = document.getElementById(id)
		checkboxElement.checked = suppliers[id]
	}
})

// Copy

const copyElement = document.getElementById("copy")
copyElement.addEventListener("click", event => {
	event.preventDefault()
	const { origin, pathname } = window.location
	const params = getParamsFromState(store.getState())
	navigator.clipboard.writeText(origin + pathname + "?" + params.toString())
})

// Init

store.dispatch(slice.actions.refresh())