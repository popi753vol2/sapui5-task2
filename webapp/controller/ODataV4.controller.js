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

        formatter: Formatter,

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

                    oTable.removeSelections(true);
                    oUiModel.setProperty("/hasSelection", false);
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

                if (!this.oDialog) {
                    this.oDialog = await this.loadFragment({
                        name: "project.view.fragments.AddProductDialogV4"
                    });
                }

                this.oDialog.setModel(new JSONModel({
                    validation: {
                        Name: {
                            valueState: ValueState.None,
                            valueStateText: ""
                        }
                    }
                }), "odataV4DialogUi");

                const oListBinding = this.byId("productsV4Table").getBinding("items");

                this.oCreateContext = oListBinding.create({
                    Name: "",
                    Description: "",
                    ReleaseDate: null,
                    DiscontinuedDate: null,
                    Rating: NaN,
                    Price: NaN
                });

                this.oDialog.setBindingContext(this.oCreateContext, "odataV4");
                this.oDialog.open();
            },

            async onSaveProduct() {
                try {
                    await this.getModel("odataV4").submitBatch("createProduct");
                        MessageToast.show("Record created!");
                        this.oDialog.close();
                        this.oCreateContext = null;
                    
                } catch (oError) {
                    MessageBox.error(`Save failed: ${oError.message}`);
                }
            },

            onCancelProduct() {
                this.oCreateContext.delete();
                this.oDialog.close();
            }

        });
    });