sap.ui.define([
    "project/controller/BaseController"
], (BaseController) => {
    "use strict";

    return BaseController.extend("project.controller.Product", {
        onInit() {
            this.getOwnerComponent()
                .getRouter()
                .getRoute("RouteProduct")
                .attachPatternMatched(this.onProductMatched, this);
        },

        onProductMatched(oEvent) {
            const sProductID = oEvent.getParameter("arguments").ProductID;
            const iProductID = Number(sProductID);
            const sProductPath = this.getModel("odataV2").createKey("/Products", {
                ID: iProductID
            });

            this.getView().bindElement({
                path: sProductPath,
                model: "odataV2",
                parameters: {
                    expand: "Category,Supplier"
                }
            });
        },

        onNavBack() {
            this.getOwnerComponent().getRouter().navTo("RouteTab", {
                tabKey: "odataV2Model"
            }, true);
        }
    });
});
