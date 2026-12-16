const data = {
    type: [
        { id: "new-site", label: "New website", desc: "Build a professional business website from scratch", base: [1500, 3000], time: [2, 5], cap: 6500, result: "New Business Website" },
        { id: "site-redesign", label: "Website redesign", desc: "Rework an outdated or underperforming website", base: [3000, 6500], time: [4, 8], cap: 7500, result: "Website Rebuild" },
        { id: "new-shopify", label: "New Shopify store", desc: "Launch a Shopify store from scratch", base: [2500, 4500], time: [3, 7], cap: 7000, result: "Shopify Launch" },
        { id: "shopify-redesign", label: "Shopify redesign", desc: "Improve an existing Shopify storefront", base: [3000, 6500], time: [4, 8], cap: 8000, result: "Shopify Rebuild" },
        { id: "migration", label: "Ecommerce migration", desc: "Move from another ecommerce platform", base: [3500, 6500], time: [5, 10], cap: 9000, result: "Ecommerce Migration" },
        { id: "custom", label: "Digital / custom project", desc: "Integrations, automation, ecommerce, AI, or another digital project", base: [3000, 6500], time: [3, 8], cap: 8500, result: "Custom Digital Project" }
    ],
    stage: [
        { id: "scratch", label: "Starting from scratch", desc: "Nothing exists yet", mod: [0, 0] },
        { id: "existing-business", label: "Existing business", desc: "The business exists but needs a new digital presence", mod: [0, 250] },
        { id: "existing-digital", label: "Existing site or store", desc: "There is something to audit, preserve, migrate, or improve", mod: [250, 500] }
    ],
    scope: [
        { id: "small", label: "Small", desc: "1–5 pages or up to 25 products", mod: [0, 0] },
        { id: "medium", label: "Medium", desc: "6–12 pages or 26–150 products", mod: [250, 750] },
        { id: "large", label: "Large", desc: "13–25 pages or 151–500 products", mod: [750, 1500] },
        { id: "complex", label: "Complex", desc: "25+ pages, 500+ products, or custom functionality", mod: [1250, 2500] }
    ],
    addons: [
        { id: "copy", label: "Copy / content help", mod: [250, 750] },
        { id: "branding", label: "Branding / visual direction", mod: [250, 750] },
        { id: "booking", label: "Booking or scheduling", mod: [0, 250] },
        { id: "payments", label: "Payments setup", mod: [0, 250] },
        { id: "subscriptions", label: "Subscriptions / memberships", mod: [250, 750] },
        { id: "integrations", label: "CRM / app integrations", mod: [250, 750] },
        { id: "migration-products", label: "Product / content migration", mod: [250, 1000] },
        { id: "automation", label: "Automation / custom workflows", mod: [250, 1000] },
        { id: "other", label: "Something else", mod: [0, 500] }
    ],
    timeline: [
        { id: "asap", label: "ASAP", desc: "Ready to start as soon as possible", rush: 1 },
        { id: "1-3", label: "1–3 months", desc: "Normal planning window", rush: 1 },
        { id: "3-6", label: "3–6 months", desc: "Plenty of planning time", rush: 1 },
        { id: "research", label: "Just researching", desc: "No fixed launch date yet", rush: 1 }
    ],
    fit: [
        { id: "yes", label: "Yes", desc: "This is within the range I expected." },
        { id: "possibly", label: "Possibly", desc: "I need to understand the scope first." },
        { id: "higher", label: "Higher than expected", desc: "I may need a leaner first phase." },
        { id: "researching", label: "Just researching", desc: "I am not ready to start yet." }
    ]
};

let state = {
    step: 1,
    type: null,
    stage: null,
    scope: null,
    addons: [],
    timeline: null,
    fit: null,
    result: null
};

function byId(collection, id) {
    return data[collection].find((item) => item.id === id);
}

function money(value) {
    return "$" + (Math.round(value / 250) * 250).toLocaleString("en-US");
}

function renderSingle(containerId, collection, key) {
    const container = document.getElementById(containerId);
    container.innerHTML = data[collection].map((item) => `
        <button class="option" type="button" data-key="${key}" data-id="${item.id}">
            <b>${item.label}</b>
            <span>${item.desc || ""}</span>
        </button>
    `).join("");
}

function renderAddons() {
    const container = document.getElementById("addon-options");
    container.innerHTML = data.addons.map((item) => `
        <button class="check-option" type="button" data-id="${item.id}">
            <b>${item.label}</b>
        </button>
    `).join("");
}

function renderFit() {
    const container = document.getElementById("fit-options");
    container.innerHTML = data.fit.map((item) => `
        <button class="option" type="button" data-fit="${item.id}">
            <b>${item.label}</b>
            <span>${item.desc}</span>
        </button>
    `).join("");
}

function showStep(step) {
    state.step = step;
    document.querySelectorAll(".step").forEach((section) => {
        section.classList.toggle("active", Number(section.dataset.step) === step);
    });
    document.getElementById("progress-bar").style.width = ((Math.min(step, 5) / 5) * 100) + "%";
    document.getElementById("estimator").scrollIntoView({ behavior: "smooth", block: "start" });
}

function requireCurrentAnswer() {
    const required = { 1: "type", 2: "stage", 3: "scope", 5: "timeline" };
    const key = required[state.step];
    if (!key || state[key]) return true;
    alert("Please choose an option first.");
    return false;
}

function calculateEstimate() {
    const type = byId("type", state.type);
    const stage = byId("stage", state.stage);
    const scope = byId("scope", state.scope);
    const timeline = byId("timeline", state.timeline);
    const selectedAddons = data.addons.filter((addon) => state.addons.includes(addon.id));

    let low = type.base[0] + stage.mod[0] + scope.mod[0];
    let high = type.base[1] + stage.mod[1] + scope.mod[1];
    let addonLow = 0;
    let addonHigh = 0;

    selectedAddons.forEach((addon) => {
        addonLow += addon.mod[0];
        addonHigh += addon.mod[1];
    });

    low += Math.min(addonLow, 1000);
    high += Math.min(addonHigh, 2000);

    low *= timeline.rush;
    high *= timeline.rush;

    if (state.scope === "small" && ["new-site", "new-shopify"].includes(state.type) && selectedAddons.length <= 1) {
        low = Math.min(low, type.base[0] + 500);
        high = Math.min(high, type.base[1] + 1000);
    }

    high = Math.min(high, type.cap);
    low = Math.min(low, Math.max(type.base[0], type.cap - 2500));
    if (low > high - 500) low = Math.max(type.base[0], high - 1500);

    const complexity = state.scope === "complex" || selectedAddons.length >= 5 ? "High" :
        state.scope === "large" || selectedAddons.length >= 3 ? "Moderate–High" :
            state.scope === "medium" || selectedAddons.length >= 2 ? "Moderate" : "Straightforward";

    let weeksLow = type.time[0];
    let weeksHigh = type.time[1];
    if (state.scope === "large") {
        weeksLow += 1;
        weeksHigh += 2;
    }
    if (state.scope === "complex") {
        weeksLow += 2;
        weeksHigh += 4;
    }
    if (selectedAddons.length >= 4) weeksHigh += 2;

    const drivers = [type.label, scope.label + " project scope"];
    selectedAddons.slice(0, 4).forEach((addon) => drivers.push(addon.label));
    if (state.stage === "existing-digital") drivers.push("Existing site/store review and preservation");

    return {
        type,
        stage,
        scope,
        timeline,
        selectedAddons,
        low,
        high,
        range: money(low) + " – " + money(high),
        timeRange: state.timeline === "asap" ? "Priority / ASAP" : weeksLow + "–" + weeksHigh + " weeks",
        complexity,
        drivers,
        customReview: state.scope === "complex" || selectedAddons.length >= 5
    };
}

function displayResult() {
    if (!state.timeline) {
        alert("Please choose an option first.");
        return;
    }

    const result = calculateEstimate();
    state.result = result;

    const article = /^[AEIOU]/.test(result.type.result) ? "an" : "a";
    document.getElementById("result-title").textContent = "Your project looks like " + article + " " + result.type.result;
    document.getElementById("result-summary").textContent = result.customReview
        ? "This project has enough moving parts that the range should stay conservative. A short review would be needed before giving a firm scope."
        : "Based on your answers, this is the most realistic preliminary range for the project as described.";
    document.getElementById("price-range").textContent = result.range;
    document.getElementById("time-range").textContent = result.timeRange;
    document.getElementById("complexity").textContent = result.complexity;
    document.getElementById("drivers").innerHTML = result.drivers.map((driver) => `<li>${driver}</li>`).join("");
    document.getElementById("lead-panel").style.display = "none";
    document.querySelectorAll("#fit-options .selected").forEach((node) => node.classList.remove("selected"));
    state.fit = null;
    updateHiddenFields();
    showStep(6);
}

function updateHiddenFields() {
    if (!state.result) return;

    const result = state.result;
    const form = document.getElementById("estimate-form");
    const visitorName = form?.elements.from_name.value.trim() || "Not provided";
    const visitorEmail = form?.elements.reply_to.value.trim() || "Not provided";
    const visitorWebsite = form?.elements.website.value.trim() || "Not provided";
    const visitorNote = form?.elements.project_note.value.trim() || "Not provided";
    const selectedFeatures = result.selectedAddons.length
        ? result.selectedAddons.map((addon) => addon.label).join(", ")
        : "No additional options selected";

    const message = [
        "PRIZIX Project Estimate",
        "",
        "Visitor name: " + visitorName,
        "Visitor email: " + visitorEmail,
        "Website: " + visitorWebsite,
        "Visitor note: " + visitorNote,
        "",
        "Project type: " + result.type.label,
        "Stage: " + result.stage.label,
        "Scope: " + result.scope.label,
        "Selected features: " + selectedFeatures,
        "Timeline: " + result.timeline.label,
        "Calculated range: " + result.range,
        "Typical timeline: " + result.timeRange,
        "Complexity: " + result.complexity,
        "Post-estimate response: " + (state.fit ? byId("fit", state.fit).label : "Not selected"),
        "Cost drivers: " + result.drivers.join(", ")
    ].join("\n");

    document.getElementById("field-project-type").value = result.type.label;
    document.getElementById("field-project-stage").value = result.stage.label;
    document.getElementById("field-project-scope").value = result.scope.label;
    document.getElementById("field-selected-features").value = selectedFeatures;
    document.getElementById("field-timeline").value = result.timeline.label;
    document.getElementById("field-calculated-range").value = result.range;
    document.getElementById("field-fit-response").value = state.fit ? byId("fit", state.fit).label : "";
    document.getElementById("field-message").value = message;
}

function chooseFit(value, node) {
    state.fit = value;
    document.querySelectorAll("#fit-options .option").forEach((option) => option.classList.remove("selected"));
    node.classList.add("selected");

    const title = document.getElementById("lead-title");
    const intro = document.getElementById("lead-intro");
    const submit = document.getElementById("estimate-submit");

    if (value === "yes") {
        title.textContent = "This looks like a good fit.";
        intro.textContent = "Send the project details to PRIZIX for a more accurate review. Booking can be offered later when the fit is clear.";
        submit.textContent = "Request my project review";
    } else if (value === "possibly") {
        title.textContent = "Let’s clarify the scope first.";
        intro.textContent = "Send the project details and PRIZIX can help separate what is essential from what can wait.";
        submit.textContent = "Review my project";
    } else if (value === "higher") {
        title.textContent = "We can look for a leaner first phase.";
        intro.textContent = "Send the project details and PRIZIX can suggest what to launch first without forcing the full project at once.";
        submit.textContent = "Show me a leaner option";
    } else {
        title.textContent = "Save the estimate for later.";
        intro.textContent = "Leave your email and project details if you want PRIZIX to keep the context for when you are ready.";
        submit.textContent = "Send me my estimate";
    }

    updateHiddenFields();
    document.getElementById("lead-panel").style.display = "block";
    document.getElementById("lead-panel").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function restart() {
    state = { step: 1, type: null, stage: null, scope: null, addons: [], timeline: null, fit: null, result: null };
    document.querySelectorAll(".selected").forEach((node) => node.classList.remove("selected"));
    document.getElementById("estimate-form").reset();
    document.getElementById("lead-panel").style.display = "none";
    document.getElementById("form-message").style.display = "none";
    showStep(1);
}

renderSingle("type-options", "type", "type");
renderSingle("stage-options", "stage", "stage");
renderSingle("scope-options", "scope", "scope");
renderSingle("timeline-options", "timeline", "timeline");
renderAddons();
renderFit();

document.addEventListener("click", (event) => {
    const option = event.target.closest(".option[data-key]");
    const check = event.target.closest(".check-option");
    const fit = event.target.closest(".option[data-fit]");

    if (option) {
        const key = option.dataset.key;
        state[key] = option.dataset.id;
        option.parentElement.querySelectorAll(".option").forEach((node) => node.classList.remove("selected"));
        option.classList.add("selected");
    }

    if (check) {
        const id = check.dataset.id;
        if (state.addons.includes(id)) {
            state.addons = state.addons.filter((addonId) => addonId !== id);
            check.classList.remove("selected");
        } else {
            state.addons.push(id);
            check.classList.add("selected");
        }
    }

    if (fit) chooseFit(fit.dataset.fit, fit);
});

document.querySelectorAll("[data-next]").forEach((button) => {
    button.addEventListener("click", () => {
        if (!requireCurrentAnswer()) return;
        showStep(state.step + 1);
    });
});

document.querySelectorAll("[data-prev]").forEach((button) => {
    button.addEventListener("click", () => showStep(state.step - 1));
});

document.getElementById("show-result").addEventListener("click", displayResult);
document.getElementById("restart").addEventListener("click", restart);

document.getElementById("estimate-form").addEventListener("prepare-inquiry", (event) => {
    if (!state.fit) {
        alert("Please tell us how the estimate compares with what you had in mind.");
        event.preventDefault();
        return;
    }
    updateHiddenFields();
});
