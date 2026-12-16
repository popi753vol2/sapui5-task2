sap.ui.define([
    "project/controller/BaseController",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/library",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "project/helper/Formatter"
],
    (BaseController, JSONModel, coreLibrary, MessageBox, MessageToast, Formatter) => {
        const ValueState = coreLibrary.ValueState;

        return BaseController.extend("project.controller.ODataV4", {

            onInit() {
                this.getView().setModel(new JSONModel({
                    hasSelection: false,
                    isDeleting: false
                }), "odataV4Ui");
            },

            onSelectionChange(oEvent) {
                this.updateSelectionState(oEvent.getSource());
            },

            onDeleteRecord(oEvent) {
                const oTable = oEvent.getSource().getParent().getParent();
                const aSelectedContexts = oTable.getSelectedContexts();

                if (!aSelectedContexts.length) {
                    MessageToast.show(this.getText("noSelectionMessage"));
                    return;
                }

                const sYes = this.getText("yes");
                const sNo = this.getText("no");
                MessageBox.confirm(this.getText("deleteConfirmationMessage"), {
                    title: this.getText("deleteConfirmationTitle"),
                    actions: [sYes, sNo],
                    emphasizedAction: sYes,
                    onClose: (sAction) => {
                        if (sAction === sYes) {
                            this.onDeleteSelectedRecords(oTable, aSelectedContexts);
                        }
                    }
                });
            },

            async onDeleteSelectedRecords(oTable, aSelectedContexts) {
                const sGroupId = "deleteSelectedProducts";
                const oModel = this.getModel("odataV4");
                const oUiModel = this.getModel("ui");
                oUiModel.setProperty("/isDeleting", true);

                try {
                    aSelectedContexts.map((oContext) => oContext.delete(sGroupId));
                    const pBatchRequest = oModel.submitBatch(sGroupId);
                    await pBatchRequest;

                    this.updateSelectionState(oTable);
                    MessageToast.show(this.getText("deleteRecordsSuccess"));
                } catch (oError) {
                    MessageBox.error(
                        oError && oError.message ||
                        this.getText("deleteRecordsFailed")
                    );
                } finally {
                    oUiModel.setProperty("/isDeleting", false);
                }
            },

            updateSelectionState(oTable) {
                const oModel = this.getModel("odataV4Ui");
                const aSelectedContexts = oTable.getSelectedContexts();
                oModel.setProperty(
                    "/hasSelection",
                    aSelectedContexts.length > 0
                );
            },

            async onAddProduct() {
                this.openDialog();
            },

            async onEditProduct(oEvent) {
                const oContext = oEvent.getSource().getBindingContext("odataV4");
                this.openDialog(oContext);
            },

            async openDialog(oProductContext) {
                if (!this.oDialog) {
                    this.oDialog = await this.loadFragment({
                        name: "project.view.fragments.AddProductDialogV4"
                    });
                    this.oDialog.setModel(new JSONModel({}), "odataV4DialogUi");
                }

                this.oDialog.getModel("odataV4DialogUi").setData({
                    validation: {},
                    bEditMode: Boolean(oProductContext)
                });

                const oModel = this.getModel("odataV4");
                if (oProductContext) {
                    const oData = oProductContext.getObject();
                    const oContextBinding = oModel.bindContext(`/Products(${oData.ID})`, null, {
                        $$updateGroupId: "saveProduct"
                    }
                    );
                    const oContext = oContextBinding.getBoundContext();
                    this.oDialogContext = oContext;
                } else {
                    const oCreateListBinding = oModel.bindList(
                        "/Products",
                        null,
                        null,
                        null,
                        { $$updateGroupId: "saveProduct" }
                    );
                    this.oDialogContext = oCreateListBinding.create({
                        Name: "",
                        Description: "",
                        ReleaseDate: null,
                        DiscontinuedDate: null,
                        Rating: NaN,
                        Price: NaN
                    });
                }

                this.oDialog.setBindingContext(this.oDialogContext, "odataV4");
                this.oDialog.open();
            },

            async onSaveProduct() {
                const oProductContext = this.oDialog.getBindingContext("odataV4");
                if (!oProductContext) {
                    MessageBox.error(this.getText("saveRecordsFailed", [this.getText("product")]));
                    return;
                }
                const oData = oProductContext.getObject();
                const oUiModel = this.oDialog.getModel("odataV4DialogUi");

                const sName = oData.Name.trim();
                const sDescription = oData.Description.trim();
                const oReleaseDate = new Date(oData.ReleaseDate);
                const oDiscontinuedDate = new Date(oData.DiscontinuedDate);

                const sRating = String(oData.Rating).trim();
                const iRating = Number(sRating);
                const sPrice = String(oData.Price).trim();
                const iPrice = Number(sPrice);

                const bReleaseDateIsValid = oReleaseDate instanceof Date;
                const bDiscontinuedDateIsValid = oDiscontinuedDate instanceof Date;

                const bValidDates = oReleaseDate < oDiscontinuedDate;

                const aValidation = [
                    ["Name", Boolean(sName), "fieldRequired"],
                    ["Description", Boolean(sDescription), "fieldRequired"],
                    ["ReleaseDate", bReleaseDateIsValid, "fieldRequired"],
                    ["ReleaseDate", bValidDates, "dateInvalid"],
                    ["DiscontinuedDate", bDiscontinuedDateIsValid, "fieldRequired"],
                    ["DiscontinuedDate", bValidDates, "dateInvalid"],
                    ["Rating", Boolean(sRating) && Number.isInteger(iRating) && iRating >= 0, "fieldRequired"],
                    ["Price", Boolean(sPrice) && !isNaN(iPrice) && iPrice >= 0, "fieldRequired"]
                ];

                const oValidation = {};
                let bIsValid = true;

                aValidation.forEach(([sField, bFieldValid, sErrorKey]) => {
                    oValidation[sField] = {
                        valueState: bFieldValid ? ValueState.None : ValueState.Error,
                        valueStateText: bFieldValid ? "" : this.getText(sErrorKey)
                    };

                    bIsValid = bIsValid && bFieldValid;
                });
                oUiModel.setProperty("/validation", oValidation);

                if (!bIsValid) {
                    MessageBox.error(this.getText("saveValidationMessage", [this.getText("product")]));
                    return;
                }

                try {
                    await this.getModel("odataV4").submitBatch("saveProduct");

                    this.byId("productsV4Table").getBinding("items").refresh();
                    MessageToast.show(this.getText("saveRecordsSuccess", [this.getText("product")]));
                    this.oDialog.close();
                    this.oDialogContext = null;

                } catch (oError) {
                    MessageBox.error(
                        oError && oError.message ||
                        this.getText("saveRecordsFailed", [this.getText("product")])
                    );
                }
            },

            async onCancelProduct() {
                this.oDialog.close();
                if (!this.oDialog.getModel("odataV4DialogUi").getProperty("/bEditMode")) {
                    await this.oDialogContext.delete();
                }
                await this.getModel("odataV4").resetChanges("saveProduct");
                this.oDialogContext = null;
            }

        });
    });