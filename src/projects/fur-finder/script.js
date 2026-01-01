import { createSlice, configureStore } from "@reduxjs/toolkit"
import data from "./data"
import space from "color-space"
import parse from "color-parse"

const RESULT_COUNT = 4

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

function createNode(html) {
	const template = document.createElement("template")
	template.innerHTML = html
	return template.content.firstElementChild
}

// State

const slice = createSlice({
	name: "options",
	initialState: {
		hsv: [ 0, 50, 50 ],
		pile: { min: 0, max: 100 },
		suppliers: Object.fromEntries(data.map(supplier => [ supplier.id, !supplier.disabled ])),
	},
	reducers: {
		setRGB(state, { payload: rgb }) { state.hsv = space.rgb.hsv(rgb) },
		setHSVComponents(state, { payload: { hue, saturation, value } }) {
			if (hue) state.hsv[0] = clamp(hue, 0, 360)
			if (saturation) state.hsv[1] = clamp(saturation, 0, 100)
			if (value) state.hsv[2] = clamp(value, 0, 100)
		},
		setPile(state, { payload: pile }) { state.pile = { ...state.pile, ...pile } },
		setSuppliers(state, { payload: suppliers }) { state.suppliers = { ...state.suppliers, ...suppliers } },
		refresh() {},
	},
})

const store = configureStore({ reducer: slice.reducer })

// Results

const maxLabDelta = labDelta(space.lab.min, space.lab.max)

const computedCache = data.map(supplier => {
	return {
		data: supplier,
		products: supplier.products.map(product => {
			return {
				data: product,
				colors: product.colors.map(color => {
					const rgb = parse(color.hex).values
					const lab = space.rgb.lab(rgb)

					return {
						rgb, lab,
						data: color,
					}
				}),
			}
		}),
	}
})

const resultsElement = document.getElementById("results")
store.subscribe(() => {
	const { hsv, pile, suppliers } = store.getState()
	const lab = space.hsv.lab(hsv)

	const filterResults = []
	for (const { data: supplier, products } of computedCache) {
		if (!suppliers[supplier.id]) continue

		for (const { data: product, colors } of products) {
			if (product.pile < pile.min || product.pile > pile.max) continue

			for (const { data: color, lab: colorLab } of colors) {
				filterResults.push({
					supplier, product, color,
					delta: labDelta(lab, colorLab),
				})
			}
		}
	}

	const displayResults = []
	while (displayResults.length < RESULT_COUNT && filterResults.length > 0) {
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

	resultsElement.innerHTML = ""
	for (const { supplier, product, color, delta } of displayResults) {
		const fields = []
		if (color.id) fields.push(color.id)
		if (product.pile) fields.push(product.pile + "mm")
		if (product.weight) fields.push(product.weight + "gsm")
		if (color.uv) fields.push("UV")
		if (color.pantone) fields.push("Pantone")

		resultsElement.appendChild(createNode(`
			<div class="result" style="--color: ${color.hex}">
				<span class="result-product">
					<a href="${color.url ?? product.url ?? supplier.url}" target="_blank">${color.name}${ product.name ? " " + product.name : "" }</a>
					<span class="result-product-supplier">${supplier.name} ${flagEmoji(supplier.country)}</span>
				</span>
				<div class="result-data">
					${fields.map(text => `<span class="field">${text}</span>`).join(`<span class="separator">•</span>`)}
				</div>
				<span class="result-match">${Math.round((1 - delta/maxLabDelta)*100)}%</span>
			</div>
		`))
	}
})

// Color Picker

const colorPickerElement = document.getElementById("color-picker")
const saturationValueElement = document.getElementById("saturation-value")
const hueElement = document.getElementById("hue")

store.subscribe(() => {
	const { hsv: [ hue, saturation, value ] } = store.getState()
	colorPickerElement.style = `--hue: ${hue}; --saturation: ${saturation}; --value: ${value}`
})

saturationValueElement.addEventListener("mousedown", (event) => {
	const rect = event.target.getBoundingClientRect()
	const saturation = (event.offsetX / rect.width)*100
	const value = (1 - event.offsetY / rect.height)*100
	store.dispatch(slice.actions.setHSVComponents({ saturation, value }))
})
hueElement.addEventListener("mousedown", (event) => {
	const rect = event.target.getBoundingClientRect()
	const hue = (event.offsetY / rect.height)*360
	store.dispatch(slice.actions.setHSVComponents({ hue }))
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
	document.getElementById("input-hex"),
	state => toHex(space.hsv.rgb(state.hsv)),
	value => {
		if (!value.startsWith("#")) value = "#" + value
		const result = parse(value)
		if (result.space === "rgb") return slice.actions.setRGB(result.values)
	}
)

;[
	{ element: document.getElementById("input-hue"), key: "hue" },
	{ element: document.getElementById("input-saturation"), key: "saturation" },
	{ element: document.getElementById("input-value"), key: "value" },
].forEach(({ element, key }, index) => {
	registerInput(
		element,
		state => Math.round(state.hsv[index]),
		value => {
			value = parseInt(value)
			if (!Number.isNaN(value)) return slice.actions.setHSVComponents({ [key]: value })
		}
	)
})

;[
	document.getElementById("input-red"),
	document.getElementById("input-green"),
	document.getElementById("input-blue"),
].forEach((element, index, array) => {
	registerInput(
		element,
		state => Math.round(space.hsv.rgb(state.hsv)[index]),
		() => {
			const rgb = array.map(element => clamp(parseInt(element.value), 0, 255))
			if (!rgb.includes(NaN)) return slice.actions.setRGB(rgb)
		}
	)
})

// Suppliers

const suppliersElement = document.getElementById("suppliers")

for (const supplier of data) {
	const { id } = supplier

	const node = createNode(`
		<div>
			<input type="checkbox" id="${id}">
			<label for="${id}">${supplier.name} ${flagEmoji(supplier.country)}</label>
		</div>
	`)

	const inputElement = node.querySelector("input")
	inputElement.checked = !supplier.disabled
	inputElement.addEventListener("change", () => {
		store.dispatch(slice.actions.setSuppliers({ [id]: inputElement.checked }))
	})

	suppliersElement.appendChild(node)
}

// Init

store.dispatch(slice.actions.refresh())