//===== DEFAULT BIZ INFO =====
const DEFAULT_SETTINGS = {
    business_name: "YOUR-BIZ-NAME", 
    business_address: "YOUR-BIZ=ADDRESS", 
    business_phone: "XXX-XXX-XXX", 
    vat_number: "",
    currency_symbol: "R", 
    vat_rate: "0", 
    delivery_fee: "99", 
    show_phandafin_footer: "true",
    business_logo: "", 
    bank: "CHEQUE", 
    bank_name: "YOUR-BIZ-BANK", 
    account_number: "000 000 0000", 
    branch_code: "9999", 
    invoice_notes: "OPTIONAL-NOTES"
};

// ===== A. State (data the app remembers) =====
let products = []; // loaded from data/products.csv
let settings = { ...DEFAULT_SETTINGS }; // loaded from data/settings.csv
let invoiceItems = []; // items on the current invoice
let feedbackTimer;

// ===== B. Page elements =====
const $ = id => document.getElementById(id);
const itemAddedFeedback = $("item-added-feedback");
const settingsPanel = $("business-settings-panel");
const invoiceBusinessLogo = $("invoice-business-logo");
const settingsBackdrop = $("settings-backdrop");
const settingsForm = $("settings-form");
const logoInput = $("setting-business-logo");

const businessNameHeading = document.getElementById("business-name");
const customerInput = document.getElementById("customer-name");
const productSelect = document.getElementById("product-select");
const quantityInput = document.getElementById("quantity");
const deliveryCheckbox = document.getElementById("delivery-checkbox");
const addItemBtn = document.getElementById("add-item-btn");
const newInvoiceBtn = document.getElementById("new-invoice-btn");
const messageText = document.getElementById("message");
const printBtn = document.getElementById("print-btn");

const invoiceBusinessName = document.getElementById("invoice-business-name");
const invoiceBusinessAddress = document.getElementById("invoice-business-address"); 
const invoiceBusinessPhone = document.getElementById("invoice-business-phone");
const invoiceNumber = document.getElementById("invoice-number");
const invoiceDate = document.getElementById("invoice-date");
const invoiceCustomer = document.getElementById("invoice-customer");
const itemsBody = document.getElementById("items-body");
const subtotalText = document.getElementById("subtotal");
const deliveryText = document.getElementById("delivery");
const vatPercentText = document.getElementById("vat-percent");
const vatAmountText = document.getElementById("vat-amount");
const grandTotalText = document.getElementById("grand-total");

// ===== C. Helper functions =====

// Turns CSV text into an array of rows. Each row is an array of cells.
function parseCSV(text) {
    const lines = text.trim().split("\n"); 
    const rows = [];

    // Start at 1 to skip the header line 
    for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (line === "") continue; // ignore blank lines 
        const cells = line.split(",");
        rows.push(cells.map(cell => cell.trim()));
    }
    return rows;
}

/* 
ALTERNATE PARSE CSV

function parseCSV(text) {
    const lines = text.replace(/^\uFEFF/, "").trim().split(/\r?\n/);
    return lines.slice(1).filter(line => line.trim()).map(line => {
      const cells = []; 
      let cell = ""; 
      let quoted = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"' && line[i + 1] === '"' && quoted) { 
          cell += '"'; i++; 
        }
        else if (ch === '"') quoted = !quoted;
        else if (ch === "," && !quoted) { 
          cells.push(cell.trim()); 
          cell = ""; 
        }
        else cell += ch;
      }
      cells.push(cell.trim()); 
      return cells;
    });
  } */

// Turns 75 into "R75.00"
function formatMoney(amount) {
    return settings.currency_symbol + amount.toFixed(2);
}

/* 
ALTERNATE FORMAT MONEY

function formatMoney(amount) {
    const value = Number.isFinite(Number(amount)) ? Number(amount) : 0;
    return `${settings.currency_symbol || "R"}${value.toFixed(2)}`;
  } 
*/

// Turns 5 into "05"
function pad(number) {
    return String(number).padStart(2, "0");
}

// ===== D. Loading data =====
async function loadCSV(path) {
    const response = await fetch(path, { cache: "no-store" }); 
    if (!response.ok) { 
        throw new Error("Could not load " + path); 
    } 
    const text = await response.text(); 
    return parseCSV(text);
}

/* 
ALTERNATE LOADCSV

async function loadCSV(path) {
    const response = await fetch(path, { cache: "no-store" });
    if (!response.ok) throw new Error(`Could not load ${path}`);
    return parseCSV(await response.text());
  }
*/

async function loadData() {
    try {
        const productRows = await loadCSV("data/products.csv");
        const settingRows = await loadCSV("data/settings.csv");

        // Turn each row into an object: { name, price } 
        products = productRows.map(row => ({
            name: row[0],
            price: Number(row[1])
        }));

        // Turn the rows into one object: { vat_rate: "0.15", ... } 
        settings = {};
        settingRows.forEach(row => {
            settings[row[0]] = row[1];
        });

        applySettings();
        fillProductDropdown();
        renderInvoice();
    } catch (error) {
        messageText.textContent = "Could not load data files. Are you using Live Server? (" + error.message + ")";
    }
}

/* 
ALT LOADDATA

async function loadData() {
    // Keep the existing CSV catalogue/settings workflow. Local overrides are layered on top.
    try {
      const [productRows, settingRows] = await Promise.all([loadCSV("data/products.csv"), loadCSV("data/settings.csv")]);
      
      products = productRows.map(row => ({ name: row[0], price: Number(row[1]) })).filter(p => p.name && Number.isFinite(p.price));
      settingRows.forEach(row => { settings[row[0]] = row[1]; });
    } catch (error) {
      // A small starter item keeps a fresh copy usable; replace it in data/products.csv when ready.
      products = [{ name: "Service / product (edit catalogue)", price: 0 }];
      console.info("Using starter catalogue/settings:", error.message);
    }
    try {
      const saved = JSON.parse(localStorage.getItem("phandafin_business_settings") || "{}");
      settings = { ...settings, ...saved };
    } catch (error) { console.warn("Saved settings could not be read.", error); }
    applySettings();
    fillProductDropdown();
    renderInvoice();
  }
*/

function applySettings() {
    const name = settings.business_name || "YOUR-BIZ-NAME";
    businessNameHeading.textContent = name;
    invoiceBusinessName.textContent = settings.business_name;
    invoiceBusinessAddress.textContent = settings.business_address;
    invoiceBusinessPhone.textContent = settings.business_phone;
    invoiceBusinessAddress.textContent = settings.business_address || "";
    invoiceBusinessPhone.textContent = settings.business_phone || "";
  
    const vatNumber = $("invoice-business-vat");
    if (vatNumber) vatNumber.textContent = settings.vat_number ? `VAT No. ${settings.vat_number}` : "";
    
    const logo = settings.business_logo || "";
    invoiceBusinessLogo.replaceChildren();
    if (logo) {
        const img = document.createElement("img"); 
        img.src = logo; 
        img.alt = `${name} logo`;
        invoiceBusinessLogo.appendChild(img);
    }

    const footer = $("invoice-footer");
    footer.hidden = settings.show_phandafin_footer === "false" || settings.show_phandafin_footer === false;

  $("invoice-title").textContent = settings.vat_number ? "Tax Invoice" : "Invoice";
  $("invoice-bank").textContent = settings.bank || "";
  $("invoice-bank-name").textContent = settings.bank_name || "";
  $("invoice-account-number").textContent = settings.account_number || "";
  $("invoice-branch-code").textContent = settings.branch_code || "";
  $("invoice-payment-ref").textContent = "Invoice number";
  $("invoice-notes").textContent = settings.invoice_notes || "";
  $("invoice-payment").hidden = ![settings.bank, settings.bank_name, settings.account_number, settings.branch_code, settings.invoice_notes].some(Boolean);
}

function fillProductDropdown() {
    productSelect.innerHTML = "";

    products.forEach((product, index) => {
        const option = document.createElement("option");
        option.value = index; // the position in the products array 
        option.textContent = product.name + " - " + formatMoney(product.price); 
        productSelect.appendChild(option);
    });
}

// ===== E. Invoice logic =====

function showAddedFeedback() {
    clearTimeout(feedbackTimer);
    itemAddedFeedback.textContent = "Item added";
    itemAddedFeedback.classList.add("is-visible");
    feedbackTimer = setTimeout(() => itemAddedFeedback.classList.remove("is-visible"), 2200);
}

function addItem() {
    messageText.textContent = ""; // clear old messages 
    itemAddedFeedback.classList.remove("is-visible");

    const product = products[productSelect.value];
    const quantity = parseInt(quantityInput.value);

    if (!product) {
        messageText.textContent = "Please choose a product.";
        return;
    }
    if (isNaN(quantity) || quantity < 1) {
        messageText.textContent = "Quantity must be 1 or more.";
        return;
    }

    invoiceItems.push({
        name: product.name,
        price: product.price,
        quantity: quantity
    });

    quantityInput.value = 1;
    renderInvoice();
    showAddedFeedback();
}

function removeItem(index) {
    invoiceItems.splice(index, 1);
    renderInvoice();
}

function renderInvoice() {
    itemsBody.innerHTML = "";
    let subtotal = 0;

    if (invoiceItems.length === 0) {
        itemsBody.innerHTML = '<tr><td colspan="5">No items added yet.</td></tr>';
    }

    invoiceItems.forEach((item, index) => {
        const lineTotal = item.price * item.quantity;
        subtotal += lineTotal;

        const row = document.createElement("tr");
        row.innerHTML = `
            <td>${item.name}</td> 
            <td>${item.quantity}</td> 
            <td>${formatMoney(item.price)}</td> 
            <td>${formatMoney(lineTotal)}</td> 
            <td class="no-print"> 
                <button class="remove-btn" data-index="${index}">Remove</button> 
            </td> 
            `;
        itemsBody.appendChild(row);
    });

    // Totals 
    const delivery = deliveryCheckbox.checked ? Number(settings.delivery_fee) : 0;
    const vatRate = Number(settings.vat_rate || 0);
    const vatAmount = (subtotal + delivery) * vatRate;
    const total = subtotal + delivery + vatAmount;

    subtotalText.textContent = formatMoney(subtotal);
    deliveryText.textContent = formatMoney(delivery);
    vatPercentText.textContent = (vatRate * 100).toFixed(0);
    vatAmountText.textContent = formatMoney(vatAmount);
    grandTotalText.textContent = formatMoney(total);
}

// ===== F. Invoice number, date and reset =====
function setInvoiceMeta() {
    const now = new Date();

    // Example result: INV-20261109-1430 
    const datePart = now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()); const timePart = pad(now.getHours()) + pad(now.getMinutes()); 
    
    invoiceNumber.textContent = "INV-" + datePart + "-" + timePart; 
    invoiceDate.textContent = now.toLocaleDateString("en-ZA");
} 

function newInvoice() { 
    invoiceItems = []; 
    customerInput.value = ""; 
    invoiceCustomer.textContent = "—"; 
    deliveryCheckbox.checked = false; 
    quantityInput.value = 1; 
    messageText.textContent = ""; 
    
    itemAddedFeedback.classList.remove("is-visible"); 

    setInvoiceMeta(); 
    renderInvoice(); 
}

/* settings card */

function openSettings() {
    $("setting-business-name").value = settings.business_name || "";
    $("setting-business-address").value = settings.business_address || "";
    $("setting-business-phone").value = settings.business_phone || "";
    $("setting-vat-number").value = settings.vat_number || "";
    $("show-phandafin-footer").checked = !(settings.show_phandafin_footer === "false" || settings.show_phandafin_footer === false);

    renderLogoUploadPreview();

    settingsBackdrop.hidden = false; 
    settingsPanel.hidden = false;

    requestAnimationFrame(() => { settingsBackdrop.classList.add("is-visible");settingsPanel.classList.add("is-open"); 
        settingsPanel.setAttribute("aria-hidden", "false"); 
    });

    document.body.classList.add("settings-open"); 
    $("close-settings-btn").focus();
}

function closeSettings() {
    settingsBackdrop.classList.remove("is-visible"); 
    settingsPanel.classList.remove("is-open"); 
    settingsPanel.setAttribute("aria-hidden", "true");
    document.body.classList.remove("settings-open");
    setTimeout(() => { 
        settingsBackdrop.hidden = true; 
        settingsPanel.hidden = true; 
    }, 260);

    $("business-settings-trigger").focus();
}

function renderLogoUploadPreview() {
    const preview = $("logo-upload-preview"); 
    preview.replaceChildren();

    if (settings.business_logo) {
      const img = document.createElement("img"); 
      img.src = settings.business_logo; 
      img.alt = "Uploaded business logo preview"; 
      preview.appendChild(img);
      $("remove-logo-btn").hidden = false;
    } else { 
        const label = document.createElement("span"); 
        label.textContent = "LOGO"; 
        preview.appendChild(label); 
        $("remove-logo-btn").hidden = true; 
    }
}

function readLogoFile(file) {
    if (!file) return;

    if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) { 
        alert("Please choose a PNG, JPG, WEBP or SVG image."); 
        logoInput.value = ""; 
        return; 
    }

    if (file.size > 2 * 1024 * 1024) { 
        alert("Please choose a logo smaller than 2 MB."); 
        logoInput.value = ""; 
        return; 
    }

    const reader = new FileReader();
    reader.onload = () => { settings.business_logo = String(reader.result); renderLogoUploadPreview(); };
    reader.onerror = () => alert("That logo could not be read. Please try another file.");
    reader.readAsDataURL(file);
}

settingsForm.addEventListener("submit", event => {
    event.preventDefault();
    settings.business_name = $("setting-business-name").value.trim() || "YOUR-BIZ-NAME";
    settings.business_address = $("setting-business-address").value.trim();
    settings.business_phone = $("setting-business-phone").value.trim();
    settings.vat_number = $("setting-vat-number").value.trim();
    settings.show_phandafin_footer = $("show-phandafin-footer").checked ? "true" : "false";
    try {
      localStorage.setItem("phandafin_business_settings", JSON.stringify(settings));
      applySettings();
      $("settings-save-note").textContent = "Saved on this device ✓";
      setTimeout(() => { 
        $("settings-save-note").textContent = ""; 
        closeSettings(); }, 650);
    } catch (error) {
      $("settings-save-note").textContent = "Could not save. Logo may be too large for browser storage.";
    }
  });

  /* end settings card */


// ===== G. Event listeners =====
addItemBtn.addEventListener("click", addItem);
deliveryCheckbox.addEventListener("change", renderInvoice);

// One listener on the table body handles every Remove button
itemsBody.addEventListener("click", function (event) {
    if (event.target.classList.contains("remove-btn")) {
        const index = Number(event.target.dataset.index);
        removeItem(index);
    }
});

// Show the customer name on the invoice as the user types
customerInput.addEventListener("input", function () { 
    invoiceCustomer.textContent = customerInput.value.trim() || "—";
});

newInvoiceBtn.addEventListener("click", newInvoice);

printBtn.addEventListener("click", function () { 
    window.print(); 
});

/* SETTINGS CARD LISTENERS */

$("business-settings-trigger").addEventListener("click", openSettings);
$("close-settings-btn").addEventListener("click", closeSettings);
$("cancel-settings-btn").addEventListener("click", closeSettings);
settingsBackdrop.addEventListener("click", closeSettings);
logoInput.addEventListener("change", event => readLogoFile(event.target.files[0]));

$("remove-logo-btn").addEventListener("click", () => { 
    settings.business_logo = ""; 
    logoInput.value = ""; 
    renderLogoUploadPreview(); 
});

document.addEventListener("keydown", event => { 
    if (event.key === "Escape" && !settingsPanel.hidden) closeSettings(); 
});


// ===== H. Start-up (keep this at the very bottom) =====
setInvoiceMeta();
loadData();