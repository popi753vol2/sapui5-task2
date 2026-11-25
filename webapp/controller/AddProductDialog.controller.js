sap.ui.define([
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/ui/core/library",
    "sap/ui/core/Fragment",
    "sap/m/MessageBox"
], function (JSONModel, MessageToast, coreLibrary, Fragment, MessageBox) {
    "use strict";
    const ValueState = coreLibrary.ValueState;

    return {
        create(oView) {
            let oDialog;

            const oBundle = oView.getModel("i18n").getResourceBundle();
            const oDataV2Model = oView.getModel("odataV2");

            const oDialogController = {

                onSaveProduct() {
                    const oData = oDialog.getModel("newProduct").getData();

                    const sName = oData.Name.trim();
                    const sDescription = oData.Description.trim();
                    const oReleaseDate = oData.ReleaseDate;
                    const oDiscontinuedDate = oData.DiscontinuedDate;

                    const sRating = String(oData.Rating).trim();
                    const iRating = Number(sRating);
                    const sPrice = String(oData.Price).trim();
                    const iPrice = Number(sPrice);

                    const sCategory = String(oData.Category || "").trim();
                    const iCategoryId = Number(sCategory);
                    const sSupplier = String(oData.Supplier || "").trim();
                    const iSupplierId = Number(sSupplier);

                    const oNewProductModel = oDialog.getModel("newProduct");
                    const oPreviousValidation = oNewProductModel.getProperty("/validation");
                    const bReleaseDateIsValid = this.isValidDate(oReleaseDate) &&
                        oPreviousValidation.ReleaseDate.valueState !== ValueState.Error;
                    const bDiscontinuedDateIsValid = this.isValidDate(oDiscontinuedDate) &&
                        oPreviousValidation.DiscontinuedDate.valueState !== ValueState.Error;

                    const aValidation = [
                        ["Name", Boolean(sName), "addFieldRequired"],
                        ["Description", Boolean(sDescription), "addFieldRequired"],
                        ["ReleaseDate", bReleaseDateIsValid, "addFieldRequired"],
                        ["DiscontinuedDate", bDiscontinuedDateIsValid, "addFieldRequired"],
                        ["Rating", Boolean(sRating) && Number.isInteger(iRating) && iRating >= 0, "addFieldRequired"],
                        ["Price", Boolean(sPrice) && !isNaN(iPrice) && iPrice >= 0, "addFieldRequired"],
                        ["Category", Boolean(sCategory) && Number.isInteger(iCategoryId), "addFieldRequired"],
                        ["Supplier", Boolean(sSupplier) && Number.isInteger(iSupplierId), "addFieldRequired"]
                    ];
                    const oValidation = {};
                    let bIsValid = true;

                    aValidation.forEach(([sField, bFieldValid, sErrorKey]) => {
                        oValidation[sField] = {
                            valueState: bFieldValid ? ValueState.None : ValueState.Error,
                            valueStateText: bFieldValid ? "" : oBundle.getText(sErrorKey)
                        };

                        bIsValid = bIsValid && bFieldValid;
                    });
                    oNewProductModel.setProperty("/validation", oValidation);

                    const sCategoryPath = oDataV2Model.createKey("/Categories", { ID: iCategoryId });
                    const sSupplierPath = oDataV2Model.createKey("/Suppliers", { ID: iSupplierId });
                    const bCategoryExists = Boolean(oDataV2Model.getProperty(sCategoryPath));
                    const bSupplierExists = Boolean(oDataV2Model.getProperty(sSupplierPath));

                    if (!bCategoryExists) {
                        oNewProductModel.setProperty("/validation/Category", {
                            valueState: ValueState.Error,
                            valueStateText: oBundle.getText("addFieldRequired")
                        });
                    }
                    if (!bSupplierExists) {
                        oNewProductModel.setProperty("/validation/Supplier", {
                            valueState: ValueState.Error,
                            valueStateText: oBundle.getText("addFieldRequired")
                        });
                    }

                    if (!bIsValid) {
                        MessageBox.error(oData.isEdit
                            ? oBundle.getText("editValidationMessage", [oBundle.getText("product")])
                            : oBundle.getText("addValidationMessage", [oBundle.getText("product")]));
                        return;
                    }

                    const oProduct = {
                        Name: sName,
                        Description: sDescription,
                        ReleaseDate: oReleaseDate,
                        DiscontinuedDate: oDiscontinuedDate,
                        Rating: iRating,
                        Price: iPrice,
                        Category: {
                            ID: oDataV2Model.getProperty(sCategoryPath + "/ID")
                        },
                        Supplier: {
                            ID: oDataV2Model.getProperty(sSupplierPath + "/ID")
                        }
                    };
                    const oCallbacks = {
                        success: () => {
                            MessageToast.show(oData.isEdit
                                ? oBundle.getText("editRecordsSuccess", [oBundle.getText("product")])
                                : oBundle.getText("addRecordsSuccess", [oBundle.getText("product")]));
                            oDialog.close();
                        },
                        error: (oError) => {
                            MessageBox.error(
                                oError && oError.message ||
                                oBundle.getText(oData.isEdit ? "editRecordsFailed" : "addRecordsFailed", [
                                    oBundle.getText("product")])
                            );
                        }
                    };

                    if (oData.isEdit) {
                        oDataV2Model.update(oData.path, oProduct, {
                            ...oCallbacks
                        });
                    } else {
                        oDataV2Model.create("/Products", oProduct, oCallbacks);
                    }
                },

                isProductFieldValid(sField, vValue) {
                    if (sField === "ReleaseDate" || sField === "DiscontinuedDate") {
                        return this.isValidDate(vValue);
                    }

                    const sValue = String((vValue === null || vValue === undefined) ? "" : vValue).trim();
                    const nValue = Number(sValue);
                    if (sField === "Rating") {
                        return Boolean(sValue) && Number.isInteger(nValue) && nValue >= 0;
                    }
                    if (sField === "Price") {
                        return Boolean(sValue) && !Number.isNaN(nValue) && nValue >= 0;
                    }
                    if (sField === "Category" || sField === "Supplier") {
                        return Boolean(sValue) && Number.isInteger(nValue);
                    }
                    return Boolean(sValue);
                },

                isValidDate(oDate) {
                    return oDate instanceof Date && !Number.isNaN(oDate.getTime());
                },

                onCancelProductDialog() {
                    oDialog.close();
                }
            };

            return {
                async open(oProductContext) {
                    if (!oDialog) {
                        oDialog = await Fragment.load({
                            name: "project.view.fragments.AddProductDialogV2",
                            controller: oDialogController
                        });
                        oView.addDependent(oDialog);
                    }

                    const oProduct = oProductContext && oProductContext.getObject();

                    oDialog.setModel(new JSONModel({
                        Name: oProduct ? oProduct.Name : "",
                        Description: oProduct ? oProduct.Description : "",
                        ReleaseDate: oProduct ? oProduct.ReleaseDate : "",
                        DiscontinuedDate: oProduct ? oProduct.DiscontinuedDate : "",
                        Rating: oProduct ? oProduct.Rating : NaN,
                        Price: oProduct ? oProduct.Price : NaN,
                        Category: oProductContext ? String(oProductContext.getProperty("Category/ID") || "") : "",
                        Supplier: oProductContext ? String(oProductContext.getProperty("Supplier/ID") || "") : "",
                        isEdit: Boolean(oProductContext),
                        path: oProductContext ? oProductContext.getPath() : "",
                        validation: {}
                    }), "newProduct");
                    this.clearProductValidation();
                    oDialog.open();
                    return oDialog;
                },

                clearProductValidation() {
                    const oValidation = {};
                    ["Name", "Description", "ReleaseDate", "DiscontinuedDate", "Rating", "Price", "Category", "Supplier"].forEach((sField) => {
                        oValidation[sField] = {
                            valueState: ValueState.None,
                            valueStateText: ""
                        };
                    });
                    oDialog.getModel("newProduct").setProperty("/validation", oValidation);
                }

            };
        }
    };
});
