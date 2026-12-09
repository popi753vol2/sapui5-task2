sap.ui.define([
    "project/controller/BaseController",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/MessageToast"
],
    (BaseController, JSONModel, MessageBox, MessageToast) => {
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
            }

        });
    });