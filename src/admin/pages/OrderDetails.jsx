import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { Clock3, Mail, MapPin, Package, Phone, Printer, ReceiptText, User } from "lucide-react";
import toast from "react-hot-toast";

import AdminPageHeader from "../components/AdminPageHeader";
import {
  createOrderReturn,
  getOrderById,
  updateDeliveryStatus,
  updateOrderReturnRefund,
  updateOrderReturnStatus,
  updatePhoneStatus,
} from "../../services/orderApi";
import { resolveAssetUrl } from "../../config/api";
import { isToyItem } from "../../utils/productType";

const phoneStatuses = [
  "En attente d'appel",
  "Confirmé au téléphone",
  "Annulé au téléphone",
  "Injoignable",
];

const deliveryStatuses = [
  "En attente",
  "En cours de préparation",
  "Expédié",
  "Livré",
];
const returnStatusLabels = {
  requested: "Retour demandé",
  in_transit: "Retour en transit",
  received_inspected: "Reçu et inspecté",
};
const refundStatusLabels = {
  pending: "En attente de décision",
  approved: "Approuvé",
  rejected: "Refusé",
};

const money = (value) => Math.floor(Number(value || 0));
const getReturnRefundLimit = (order, returnCase) =>
  Number(
    (returnCase.items || [])
      .reduce((total, item) => {
        const orderItem = order.orderItems?.[item.orderItemIndex];
        return total + Number(orderItem?.price || 0) * Number(item.quantity || 0);
      }, 0)
      .toFixed(2)
  );
const normalizePhoneStatus = (status) =>
  status === "En attente d d'appel" ? "En attente d'appel" : status;

function InfoPanel({ icon: Icon, title, children }) {
  return (
    <div className="rounded-xl border border-[#E8DED1] bg-white p-4 shadow-[0_6px_24px_rgba(17,17,17,0.035)]">
      <div className="mb-3 flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFF7EE] text-velora-gold">
          <Icon size={16} />
        </div>
        <h3 className="text-sm font-semibold text-velora-dark">{title}</h3>
      </div>
      <div className="text-sm leading-6 text-velora-textGray">{children}</div>
    </div>
  );
}

export default function OrderDetails() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState("");
  const [inspectionDrafts, setInspectionDrafts] = useState({});
  const [refundDrafts, setRefundDrafts] = useState({});

  useEffect(() => {
    const loadOrder = async () => {
      try {
        const data = await getOrderById(id);
        setOrder(data.order || data);
      } catch (error) {
        console.log(error);
        toast.error("Commande introuvable.");
      } finally {
        setLoading(false);
      }
    };

    loadOrder();
  }, [id]);

  const totals = useMemo(() => {
    if (!order) return { items: 0, shipping: 0, total: 0 };
    return {
      items: Number(order.itemsPrice || 0),
      shipping: Number(order.shippingPrice || 0),
      total: Number(order.totalPrice || 0),
    };
  }, [order]);

  const updateStatus = async (field, status) => {
    try {
      setSaving(field);
      const updated =
        field === "phone"
          ? await updatePhoneStatus(order._id, status)
          : await updateDeliveryStatus(order._id, status);
      setOrder(updated);
      toast.success("Statut mis à jour.");
    } catch (error) {
      console.log(error);
      toast.error(
        error.response?.data?.message ||
          "Impossible de mettre à jour le statut."
      );
    } finally {
      setSaving("");
    }
  };

  const requestFullReturn = async () => {
    const alreadyRequested = new Map();
    for (const returnCase of order.returns || []) {
      for (const item of returnCase.items || []) {
        const index = Number(item.orderItemIndex);
        alreadyRequested.set(
          index,
          (alreadyRequested.get(index) || 0) + Number(item.quantity || 0)
        );
      }
    }

    const items = (order.orderItems || [])
      .map((item, orderItemIndex) => ({
        orderItemIndex,
        quantity:
          Number(item.quantity || 0) -
          (alreadyRequested.get(orderItemIndex) || 0),
      }))
      .filter((item) => item.quantity > 0);

    if (!items.length) {
      toast.error("Tous les articles sont déjà associés à un retour.");
      return;
    }

    try {
      setSaving("return-request");
      setOrder(await createOrderReturn(order._id, items));
      toast.success("Demande de retour créée.");
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Impossible de créer la demande de retour."
      );
    } finally {
      setSaving("");
    }
  };

  const updateReturnStatus = async (returnCase, status) => {
    let inspectionItems;

    if (status === "received_inspected") {
      inspectionItems = (returnCase.items || []).map((returnItem) => {
        const orderItem = order.orderItems?.[returnItem.orderItemIndex];
        if (orderItem?.type === "pack") {
          return {
            orderItemIndex: returnItem.orderItemIndex,
            components: (orderItem.components || []).map((_, componentIndex) => {
              const key = `${returnCase._id}:${returnItem.orderItemIndex}:${componentIndex}`;
              const value = inspectionDrafts[key];
              return {
                componentIndex,
                sellableQuantity: value === "" || value === undefined
                  ? Number.NaN
                  : Number(value),
              };
            }),
          };
        }

        const key = `${returnCase._id}:${returnItem.orderItemIndex}`;
        const value = inspectionDrafts[key];
        return {
          orderItemIndex: returnItem.orderItemIndex,
          sellableQuantity: value === "" || value === undefined
            ? Number.NaN
            : Number(value),
        };
      });

      const quantities = inspectionItems.flatMap((item) => [
        item.sellableQuantity,
        ...(item.components || []).map(
          (component) => component.sellableQuantity
        ),
      ]);
      if (quantities.some((quantity) => !Number.isInteger(quantity) || quantity < 0)) {
        toast.error("Saisissez le nombre d'articles vendables après inspection.");
        return;
      }
    }

    try {
      setSaving(`return-${returnCase._id}`);
      setOrder(
        await updateOrderReturnStatus(
          order._id,
          returnCase._id,
          status,
          inspectionItems
        )
      );
      toast.success("Étape du retour enregistrée.");
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Impossible de mettre à jour le retour."
      );
    } finally {
      setSaving("");
    }
  };

  const setInspectionQuantity = (key, value) => {
    setInspectionDrafts((current) => ({ ...current, [key]: value }));
  };

  const updateReturnRefund = async (returnCase, status) => {
    const rawAmount = refundDrafts[returnCase._id] ??
      String(getReturnRefundLimit(order, returnCase));
    const amount = Number(rawAmount);
    const maximum = getReturnRefundLimit(order, returnCase);

    if (
      status === "approved" &&
      (!Number.isFinite(amount) || amount < 0 || amount > maximum)
    ) {
      toast.error(`Montant invalide. Maximum autorisé : ${maximum.toFixed(2)} DT.`);
      return;
    }

    try {
      setSaving(`refund-${returnCase._id}`);
      setOrder(
        await updateOrderReturnRefund(
          order._id,
          returnCase._id,
          status,
          status === "approved" ? amount : undefined
        )
      );
      toast.success(
        status === "approved"
          ? "Remboursement approuvé dans le dossier. Effectuez le paiement séparément."
          : "Remboursement refusé."
      );
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Impossible d'enregistrer la décision de remboursement."
      );
    } finally {
      setSaving("");
    }
  };

  const setRefundAmount = (returnId, value) => {
    setRefundDrafts((current) => ({ ...current, [returnId]: value }));
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <p className="text-sm font-semibold text-velora-textGray">Chargement de la commande...</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <p className="text-sm font-semibold text-red-600">Commande introuvable</p>
      </div>
    );
  }

  const showVariantColumns = order.orderItems?.some((item) => !isToyItem(item));
  const returnQuantities = new Map();
  for (const returnCase of order.returns || []) {
    for (const item of returnCase.items || []) {
      const index = Number(item.orderItemIndex);
      returnQuantities.set(
        index,
        (returnQuantities.get(index) || 0) + Number(item.quantity || 0)
      );
    }
  }
  const canRequestReturn =
    ["Expédié", "Livré"].includes(order.deliveryStatus) &&
    (order.orderItems || []).some(
      (item, index) =>
        Number(item.quantity || 0) > (returnQuantities.get(index) || 0)
    );

  return (
    <>
      <AdminPageHeader
        title={order.orderNumber || `Commande #${order._id.slice(-8)}`}
        description=""
        breadcrumb={["Commandes", "Détail"]}
        backTo="/admin/orders"
        action={(
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-velora-gold px-4 text-sm font-semibold text-white transition-colors hover:bg-velora-goldHover"
          >
            <Printer size={16} />
            Imprimer la facture
          </button>
        )}
      />

      <section className="print-invoice" aria-label="Facture imprimable">
        <header className="print-invoice-header">
          <div>
            <p className="print-brand">The aDoraBle woof co.</p>
          </div>
          <div className="print-invoice-meta">
            <p className="print-label">Facture</p>
            <p className="print-order-number">{order.orderNumber || "-"}</p>
            <p className="print-muted">
              {order.createdAt
                ? new Intl.DateTimeFormat("fr-FR", {
                    day: "2-digit",
                    month: "long",
                    year: "numeric",
                  }).format(new Date(order.createdAt))
                : "-"}
            </p>
          </div>
        </header>

        <div className="print-invoice-details">
          <div>
            <p className="print-label">Client</p>
            <p>{order.shippingAddress?.fullName || order.user?.name || "Client invite"}</p>
            <p>{order.shippingAddress?.phone || "-"}</p>
            <p>{order.shippingAddress?.email || order.user?.email || "-"}</p>
          </div>
          <div>
            <p className="print-label">Adresse de livraison</p>
            <p>{order.shippingAddress?.address || "-"}</p>
            <p>
              {order.shippingAddress?.zipCode || "-"} {order.shippingAddress?.city || ""}
            </p>
            {order.shippingAddress?.governorate && <p>{order.shippingAddress.governorate}</p>}
          </div>
          <div>
            <p className="print-label">Mode de paiement</p>
            <p>{order.paymentMethod || "Paiement à la livraison"}</p>
          </div>
        </div>

        <table className="print-invoice-table">
          <thead>
            <tr>
              <th>Produit</th>
              {showVariantColumns && <th>Taille</th>}
              {showVariantColumns && <th>Couleur</th>}
              <th className="print-number">Qté</th>
              <th className="print-number">Prix unitaire</th>
              <th className="print-number">Total</th>
            </tr>
          </thead>
          <tbody>
            {order.orderItems?.map((item, index) => (
              <tr key={`${item.product || item.pack || item.name}-${index}`}>
                <td>
                  {item.name || "Produit"}
                  {item.type === "pack" && item.components?.length > 0 && (
                    <ul className="mt-1 text-xs text-velora-textGray">
                      {item.components.map((component, componentIndex) => (
                        <li key={`${component.productId}-${componentIndex}`}>
                          {component.productName}: {component.hasSizeVariants || (component.hasSizeVariants === undefined && component.size && component.size !== "Standard") ? component.size || "-" : "Sans taille"}
                          {Number(component.quantity) > 1 ? ` × ${component.quantity}` : ""}
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
                {showVariantColumns && (
                  <>
                    <td>{isToyItem(item) ? "" : item.type === "pack" ? "Voir détail" : item.selectedSize || "-"}</td>
                    <td>{isToyItem(item) || item.type === "pack" ? "" : item.selectedColor || "-"}</td>
                  </>
                )}
                <td className="print-number">{item.quantity || 0}</td>
                <td className="print-number">{money(item.price)} DT</td>
                <td className="print-number">
                  {money(Number(item.price || 0) * Number(item.quantity || 0))} DT
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="print-invoice-totals">
          <div><span>Sous-total</span><strong>{money(totals.items)} DT</strong></div>
          <div><span>Livraison</span><strong>{money(totals.shipping)} DT</strong></div>
          <div className="print-total"><span>Total</span><strong>{money(totals.total)} DT</strong></div>
        </div>

      </section>

      <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-7">
        <div className="mb-5 grid gap-3 rounded-xl border border-[#E8DED1] bg-[#FCFAF7] p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:p-4">
          <div className="min-w-0">
            <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#918579]">Référence</p>
            <p className="mt-1 truncate text-xl font-black tracking-[-0.04em] text-velora-dark">
              {order.orderNumber || "-"}
            </p>
            <p className="mt-2 flex items-center gap-2 text-xs text-velora-textGray">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#C96A26]" />
              {order.createdAt ? new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(order.createdAt)) : "-"}
            </p>
          </div>

          <div className="flex items-center justify-end">
            <div className="rounded-lg border border-[#E7DED2] bg-white px-4 py-3 text-center shadow-sm">
              <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#918579]">Commande</p>
              <p className="mt-1 text-lg font-black tracking-[0.08em] text-velora-dark">
                #{(order._id || "").slice(-8).toUpperCase()}
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <div className="grid gap-4 md:grid-cols-3">
            <InfoPanel icon={User} title="Client">
              <p className="font-semibold text-velora-dark">
                {order.shippingAddress?.fullName || order.user?.name || "Client invite"}
              </p>
              <p>{order.user?.email || order.shippingAddress?.email || "-"}</p>
            </InfoPanel>

            <InfoPanel icon={Phone} title="Contact">
              <p>{order.shippingAddress?.phone || "-"}</p>
              <p>{order.shippingAddress?.email || "-"}</p>
            </InfoPanel>

            <InfoPanel icon={MapPin} title="Adresse">
              <p>{order.shippingAddress?.address || "-"}</p>
              <p>
                {order.shippingAddress?.city || "-"} {order.shippingAddress?.zipCode || ""}
              </p>
            </InfoPanel>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#E8DED1] bg-white shadow-[0_6px_24px_rgba(17,17,17,0.035)]">
            <div className="border-b border-[#EFE7DC] px-5 py-4 sm:px-6">
              <h2 className="text-base font-bold text-velora-dark">Articles commandés</h2>
              <p className="mt-1 text-xs text-velora-textGray">Détail des produits et options sélectionnés.</p>
            </div>
            <div className="divide-y divide-[#efe7dc]">
              {order.orderItems?.map((item) => (
                  <div key={`${item.product}-${item.selectedSize}-${item.selectedColor}`} className="grid gap-4 px-5 py-4 transition-colors hover:bg-[#FCFAF7] sm:px-6 md:grid-cols-[minmax(0,1fr)_120px]">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E7DED2] bg-[#FCFAF7]">
                      {item.image ? (
                        <img
                          src={resolveAssetUrl(item.image, 160)}
                          alt={item.name}
                          loading="lazy"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <Package size={18} className="text-[#C96A26]" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <p className="truncate font-semibold text-velora-dark">{item.name}</p>
                    <div className="mt-2 flex flex-wrap gap-2 text-xs text-velora-textGray">
                      <span>Quantité: {item.quantity}</span>
                      {item.type === "pack" ? (
                        <div className="mt-2 space-y-1 text-xs text-velora-textGray">
                          {(item.components || []).map((component, componentIndex) => (
                            <p key={`${component.productId}-${componentIndex}`}>
                              {component.productName}: {component.hasSizeVariants || (component.hasSizeVariants === undefined && component.size && component.size !== "Standard") ? component.size || "-" : "Sans taille"}
                              {Number(component.quantity) > 1 ? ` × ${component.quantity}` : ""}
                            </p>
                          ))}
                        </div>
                      ) : !isToyItem(item) && (
                        <>
                          <span>Taille: {item.selectedSize || "-"}</span>
                          <span>Couleur: {item.selectedColor || "-"}</span>
                        </>
                      )}
                      {item.customization?.petName && (
                        <span>Nom: {item.customization.petName}</span>
                      )}
                      {item.customization?.phoneNumber && (
                        <span>Téléphone: {item.customization.phoneNumber}</span>
                      )}
                    </div>
                    </div>
                  </div>
                  <p className="text-sm font-semibold text-velora-dark md:text-right">
                    {money(Number(item.price || 0) * Number(item.quantity || 1))} DT
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <aside className="space-y-5">
          <div className="rounded-xl border border-[#E8DED1] bg-white p-4 shadow-[0_6px_24px_rgba(17,17,17,0.035)]">
            <div className="flex items-center gap-2">
              <Package size={18} className="text-velora-gold" />
              <h3 className="font-semibold text-velora-dark">Statuts</h3>
            </div>

            <label className="mt-5 block">
              <span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.2em] text-velora-textGray">
                Confirmation téléphone
              </span>
              <select
                value={normalizePhoneStatus(order.phoneVerificationStatus) || phoneStatuses[0]}
                disabled={saving === "phone"}
                onChange={(e) => updateStatus("phone", e.target.value)}
                className="h-11 w-full rounded-xl border border-[#e7ded2] bg-[#fcfaf7] px-3 text-sm text-velora-dark outline-none transition focus:border-velora-gold focus:ring-2 focus:ring-velora-gold/10 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {phoneStatuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>

            <label className="mt-4 block">
              <span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.2em] text-velora-textGray">
                Livraison
              </span>
              <select
                value={order.deliveryStatus || deliveryStatuses[0]}
                disabled={saving === "delivery"}
                onChange={(e) => updateStatus("delivery", e.target.value)}
                className="h-11 w-full rounded-xl border border-[#e7ded2] bg-[#fcfaf7] px-3 text-sm text-velora-dark outline-none transition focus:border-velora-gold focus:ring-2 focus:ring-velora-gold/10 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {deliveryStatuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
                {order.deliveryStatus === "Retourné" && (
                  <option value="Retourné" disabled>
                    Retourné (historique)
                  </option>
                )}
              </select>
            </label>
          </div>

          <div className="rounded-xl border border-[#E8DED1] bg-white p-4 shadow-[0_6px_24px_rgba(17,17,17,0.035)]">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold text-velora-dark">Retours et inspection</h3>
                <p className="mt-1 text-xs text-velora-textGray">
                  Le stock vendable revient uniquement après réception et inspection.
                </p>
              </div>
              {canRequestReturn && (
                <button
                  type="button"
                  disabled={Boolean(saving)}
                  onClick={requestFullReturn}
                  className="rounded-lg border border-[#C96A26] px-3 py-2 text-xs font-semibold text-[#C96A26] disabled:opacity-50"
                >
                  Demander retour complet
                </button>
              )}
            </div>

            {(order.returns || []).length ? (
              <div className="space-y-4">
                {(order.returns || []).map((returnCase) => (
                  <div
                    key={returnCase._id}
                    className="rounded-lg border border-[#EFE7DC] bg-[#FCFAF7] p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-velora-dark">
                        {returnStatusLabels[returnCase.status] || "Retour"}
                      </p>
                      {returnCase.status === "requested" && (
                        <button
                          type="button"
                          disabled={Boolean(saving)}
                          onClick={() =>
                            updateReturnStatus(returnCase, "in_transit")
                          }
                          className="rounded-md bg-velora-gold px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          Confirmer l’expédition retour
                        </button>
                      )}
                    </div>

                    <div className="mt-3 space-y-3">
                      {(returnCase.items || []).map((returnItem) => {
                        const orderItem =
                          order.orderItems?.[returnItem.orderItemIndex];
                        if (!orderItem) return null;

                        return (
                          <div
                            key={returnItem.orderItemIndex}
                            className="border-t border-[#EFE7DC] pt-3"
                          >
                            <p className="text-xs font-semibold text-velora-dark">
                              {orderItem.name} — {returnItem.quantity} à retourner
                            </p>

                            {orderItem.type === "pack" ? (
                              <div className="mt-2 space-y-2 pl-3">
                                {(orderItem.components || []).map(
                                  (component, componentIndex) => {
                                    const inspectedComponent =
                                      returnItem.components?.find(
                                        (entry) =>
                                          entry.componentIndex === componentIndex
                                      );
                                    const maximum =
                                      Number(component.quantity || 1) *
                                      Number(returnItem.quantity);
                                    const key = `${returnCase._id}:${returnItem.orderItemIndex}:${componentIndex}`;

                                    return (
                                      <div
                                        key={`${component.productId}-${componentIndex}`}
                                        className="flex flex-wrap items-center justify-between gap-2 text-xs"
                                      >
                                        <span>
                                          {component.productName || "Composant"} × {maximum}
                                          {returnCase.status === "received_inspected" &&
                                            ` · Vendable ${inspectedComponent?.sellableQuantity || 0} / Endommagé ${maximum - Number(inspectedComponent?.sellableQuantity || 0)}`}
                                        </span>
                                        {returnCase.status === "in_transit" && (
                                          <label className="flex items-center gap-2">
                                            Vendable
                                            <input
                                              type="number"
                                              min="0"
                                              max={maximum}
                                              step="1"
                                              value={inspectionDrafts[key] ?? ""}
                                              onChange={(event) =>
                                                setInspectionQuantity(
                                                  key,
                                                  event.target.value
                                                )
                                              }
                                              className="w-20 rounded border border-[#E7DED2] bg-white px-2 py-1"
                                            />
                                          </label>
                                        )}
                                      </div>
                                    );
                                  }
                                )}
                              </div>
                            ) : (
                              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                                {returnCase.status === "received_inspected" ? (
                                  <span>
                                    Vendable {returnItem.sellableQuantity || 0} /
                                    {" "}Endommagé {Number(returnItem.quantity) - Number(returnItem.sellableQuantity || 0)}
                                  </span>
                                ) : (
                                  <span>Produit individuel</span>
                                )}
                                {returnCase.status === "in_transit" && (
                                  <label className="flex items-center gap-2">
                                    Vendable
                                    <input
                                      type="number"
                                      min="0"
                                      max={returnItem.quantity}
                                      step="1"
                                      value={
                                        inspectionDrafts[
                                          `${returnCase._id}:${returnItem.orderItemIndex}`
                                        ] ?? ""
                                      }
                                      onChange={(event) =>
                                        setInspectionQuantity(
                                          `${returnCase._id}:${returnItem.orderItemIndex}`,
                                          event.target.value
                                        )
                                      }
                                      className="w-20 rounded border border-[#E7DED2] bg-white px-2 py-1"
                                    />
                                  </label>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {returnCase.status === "in_transit" && (
                      <button
                        type="button"
                        disabled={Boolean(saving)}
                        onClick={() =>
                          updateReturnStatus(returnCase, "received_inspected")
                        }
                        className="mt-4 rounded-md bg-velora-gold px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        Enregistrer l’inspection
                      </button>
                    )}

                    {returnCase.status === "received_inspected" && (
                      <div className="mt-4 border-t border-[#EFE7DC] pt-3">
                        <p className="text-xs font-semibold text-velora-dark">
                          Remboursement :{" "}
                          {refundStatusLabels[returnCase.refundStatus || "pending"]}
                          {returnCase.refundStatus === "approved" &&
                            ` · ${Number(returnCase.refundAmount || 0).toFixed(2)} DT`}
                        </p>
                        {(!returnCase.refundStatus ||
                          returnCase.refundStatus === "pending") && (
                          <div className="mt-2 flex flex-wrap items-end gap-2">
                            <label className="text-xs">
                              Montant autorisé (maximum{" "}
                              {getReturnRefundLimit(order, returnCase).toFixed(2)} DT)
                              <input
                                type="number"
                                min="0"
                                max={getReturnRefundLimit(order, returnCase)}
                                step="0.01"
                                value={
                                  refundDrafts[returnCase._id] ??
                                  String(getReturnRefundLimit(order, returnCase))
                                }
                                onChange={(event) =>
                                  setRefundAmount(
                                    returnCase._id,
                                    event.target.value
                                  )
                                }
                                className="mt-1 block w-36 rounded border border-[#E7DED2] bg-white px-2 py-1.5"
                              />
                            </label>
                            <button
                              type="button"
                              disabled={Boolean(saving)}
                              onClick={() =>
                                updateReturnRefund(returnCase, "approved")
                              }
                              className="rounded-md bg-emerald-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                            >
                              Approuver
                            </button>
                            <button
                              type="button"
                              disabled={Boolean(saving)}
                              onClick={() =>
                                updateReturnRefund(returnCase, "rejected")
                              }
                              className="rounded-md border border-red-300 px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-50"
                            >
                              Refuser
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-velora-textGray">
                Aucun retour demandé pour cette commande.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-[#E8DED1] bg-white p-4 shadow-[0_6px_24px_rgba(17,17,17,0.035)]">
            <div className="mb-4 flex items-center gap-2">
              <Clock3 size={18} className="text-velora-gold" />
              <h3 className="font-semibold text-velora-dark">Historique des statuts</h3>
            </div>

            {order.statusHistory?.length ? (
              <div className="space-y-3">
                {[...order.statusHistory].reverse().map((entry, index) => (
                  <div key={`${entry.type}-${entry.changedAt}-${index}`} className="border-l-2 border-[#E7DED2] pl-3">
                    <p className="text-xs font-semibold text-velora-dark">
                      {entry.type === "phone" ? "Téléphone" : "Livraison"}: {entry.status}
                    </p>
                    <p className="mt-1 text-[11px] text-velora-textGray">
                      {entry.previousStatus ? `${entry.previousStatus} → ` : "Créé avec "}
                      {entry.changedAt ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" }).format(new Date(entry.changedAt)) : "Date inconnue"}
                    </p>
                    {entry.changedBy?.name && (
                      <p className="mt-1 text-[11px] text-velora-textGray">
                        Par {entry.changedBy.name}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-velora-textGray">Aucun historique disponible pour cette commande.</p>
            )}
          </div>

          <div className="rounded-xl border border-[#E8DED1] bg-white p-4 shadow-[0_6px_24px_rgba(17,17,17,0.035)]">
            <div className="mb-5 flex items-center gap-2">
              <ReceiptText size={18} className="text-velora-gold" />
              <h3 className="font-semibold text-velora-dark">Total</h3>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between text-velora-textGray">
                <span>Articles</span>
                <strong className="text-velora-dark">{money(totals.items)} DT</strong>
              </div>
              <div className="flex justify-between text-velora-textGray">
                <span>Livraison</span>
                <strong className="text-velora-dark">{money(totals.shipping)} DT</strong>
              </div>
                <div className="border-t border-[#EFE7DC] pt-4">
                <div className="flex items-center justify-between text-velora-dark">
                  <span className="font-semibold">Total</span>
                  <strong className="text-lg font-bold">{money(totals.total)} DT</strong>
                </div>
              </div>
            </div>
          </div>

          <InfoPanel icon={Mail} title="Facture">
            {order.invoiceSent ? "Facture envoyée au client." : "Facture non envoyée."}
          </InfoPanel>
        </aside>
      </div>
      </div>
    </>
  );
}

