import { apiFetch } from "./restaurantApi";

const LOGIN_SUBSCRIPTION_HANDOFF_MAX_AGE_MS = 15_000;
let loginSubscriptionHandoff = null;

export function saveAuthSession(data) {
  loginSubscriptionHandoff = null;
  localStorage.removeItem("texos-token");
  localStorage.setItem("texos-owner", JSON.stringify({
    ownerId: data.ownerId,
    fullName: data.fullName,
    email: data.email,
    phone: data.phone,
    avatarImage: data.avatarImage,
  }));
  const restaurants = Array.isArray(data.restaurants) ? data.restaurants : [];
  localStorage.setItem("texos-restaurants", JSON.stringify(restaurants));
  localStorage.removeItem("texos-active-restaurant");
  if (restaurants.length) {
    localStorage.setItem("texos-active-restaurant", String(restaurants[0].restaurantId));
  }
}

export function rememberLoginSubscriptionStatus(restaurantId, status) {
  loginSubscriptionHandoff = {
    restaurantId: String(restaurantId),
    status: { entitled: status.entitled, status: status.status },
    checkedAt: Date.now(),
  };
}

export function consumeLoginSubscriptionStatus(restaurantId) {
  const handoff = loginSubscriptionHandoff;
  loginSubscriptionHandoff = null;
  if (!handoff
      || handoff.restaurantId !== String(restaurantId)
      || Date.now() - handoff.checkedAt > LOGIN_SUBSCRIPTION_HANDOFF_MAX_AGE_MS) {
    return null;
  }
  return handoff.status;
}

export async function routeAfterAuth(data, navigate, planId = "") {
  saveAuthSession(data);
  const restaurantId = data.restaurants?.[0]?.restaurantId;
  if (data.onboardingRequired || !restaurantId) {
    navigate(`/onboarding?planId=${encodeURIComponent(planId)}`, { replace: true });
    return;
  }
  try {
    const response = await apiFetch(
      `/api/subscriptions/status?restaurantId=${encodeURIComponent(restaurantId)}`,
      { headers: { Accept: "application/json" } },
    );
    if (!response.ok) throw new Error("Subscription status could not be verified.");
    const subscription = await response.json();
    if (subscription.entitled) {
      localStorage.removeItem("texos-pending-plan-id");
      rememberLoginSubscriptionStatus(restaurantId, subscription);
      navigate("/dashboard", { replace: true });
      return;
    }
    if (subscription.status === "EXPIRED") {
      navigate("/?subscription=expired#pricing", { replace: true });
      return;
    }
    const extra = planId ? `&planId=${encodeURIComponent(planId)}` : "";
    navigate(`/plans?restaurantId=${encodeURIComponent(restaurantId)}${extra}${subscription.status === "PENDING" ? "&pending=1" : ""}`, { replace: true });
  } catch {
    navigate(`/plans?restaurantId=${encodeURIComponent(restaurantId)}${planId ? `&planId=${encodeURIComponent(planId)}` : ""}`, { replace: true });
  }
}

export function clearAuthSession() {
  loginSubscriptionHandoff = null;
  for (const key of [
    "texos-token",
    "texos-owner",
    "texos-restaurants",
    "texos-active-restaurant",
    "texos-pending-plan-id",
  ]) {
    localStorage.removeItem(key);
  }
}

export async function logoutAuthSession() {
  const response = await apiFetch("/api/auth/logout", { method: "POST" });
  if (!response.ok) {
    throw new Error(`Could not sign out securely (HTTP ${response.status}).`);
  }
  clearAuthSession();
}

export function clearAllTexosData() {
  clearAuthSession();
  for (let index = localStorage.length - 1; index >= 0; index -= 1) {
    const key = localStorage.key(index);
    if (key?.startsWith("texos-") || key?.startsWith("texos_")) {
      localStorage.removeItem(key);
    }
  }
}

export function rememberPlanId(planId) {
  if (planId) localStorage.setItem("texos-pending-plan-id", String(planId));
  else localStorage.removeItem("texos-pending-plan-id");
}

export function getRememberedPlanId() {
  return localStorage.getItem("texos-pending-plan-id") || "";
}
