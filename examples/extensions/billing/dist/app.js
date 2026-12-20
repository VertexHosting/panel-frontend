import { mount } from "./vpanel.js";

// All amounts and invoices are sample data. No billing API is involved.
const now = new Date();
function month(offset) {
    return new Date(now.getFullYear(), now.getMonth() + offset, 1);
}

mount(({ page, instance, appearance }, { navigate }) => {
    const invoices = page === "invoices";
    const nextPayment = month(1).toLocaleDateString(undefined, {
        dateStyle: "medium",
    });
    const service = instance?.name ?? "Example workspace";
    document.body.dataset.appearance = appearance;
    document.querySelector("#heading").textContent = invoices
        ? "Payment history"
        : "Monthly plan";
    document.querySelector("#subtitle").textContent = page
        ? service
        : "Next payment on " + nextPayment;
    document.querySelector("#amount").hidden = invoices;

    const open = document.querySelector("#open");
    open.textContent = invoices
        ? "Back to billing"
        : page
          ? "View invoices"
          : "View plan";
    open.onclick = () => navigate(page && !invoices ? "invoices" : "overview");

    if (!page) return;
    if (invoices) {
        const list = document.querySelector("#invoices");
        list.hidden = false;
        for (let i = 0; i < 4; i++) {
            const row = document
                .querySelector("#invoice")
                .content.cloneNode(true);
            row.querySelector(".period").textContent = month(
                -i,
            ).toLocaleDateString(undefined, {
                month: "long",
                year: "numeric",
            });
            list.append(row);
        }
    } else {
        document.querySelector("main").hidden = false;
        document.querySelector("#service").textContent = service;
        document.querySelector("#payment").textContent = nextPayment;
    }
});
