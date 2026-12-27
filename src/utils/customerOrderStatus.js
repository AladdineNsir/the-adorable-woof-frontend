const RETURN_STATUS_LABELS = {
  requested: "Retour demandé",
  in_transit: "Retour en transit",
  received_inspected: "Retour reçu et inspecté",
};

const REFUND_STATUS_LABELS = {
  pending: "Décision de remboursement en attente",
  approved: "Remboursement approuvé",
  rejected: "Remboursement refusé",
};

export const getReturnStatusLabel = (status) =>
  RETURN_STATUS_LABELS[status] || "Statut de retour inconnu";

export const getRefundStatusLabel = (status) =>
  REFUND_STATUS_LABELS[status] || "Statut de remboursement inconnu";

export const getCustomerOrderStatus = (order) => {
  const returns = Array.isArray(order?.returns) ? order.returns : [];
  if (returns.length) {
    return getReturnStatusLabel(returns[returns.length - 1].status);
  }
  if (order?.deliveryStatus === "Retourné") return "Retour historique";
  return (
    order?.deliveryStatus ||
    order?.phoneVerificationStatus ||
    "En attente"
  );
};

export const getCustomerOrderStatusTone = (order) => {
  const returns = Array.isArray(order?.returns) ? order.returns : [];
  if (returns.length) {
    return returns[returns.length - 1].status === "received_inspected"
      ? "success"
      : "info";
  }
  if (order?.deliveryStatus === "Retourné") return "info";
  return order?.deliveryStatus === "Livré" ? "success" : "warning";
};
