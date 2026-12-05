import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "./restaurantApi";
import "./AdminPortal.css";

const EMPTY_PLAN_FORM = {
  name: "",
  description: "",
  price: "",
  durationDays: "",
  trialPlan: false,
  active: true,
};
const EMPTY_COMPLIANCE_FORM = {
  customerName: "",
  customerEmail: "",
  customerPhone: "",
  ownerName: "",
  ownerEmail: "",
  ownerPhone: "",
  restaurantName: "",
};

async function adminRequest(path, _authenticated, options = {}) {
  const response = await apiFetch(path, {
    ...options,
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || `Request failed (HTTP ${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return data;
}

export default function AdminPortal() {
  const navigate = useNavigate();
  const [authenticated, setAuthenticated] = useState(false);
  const token = authenticated;
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("texos-theme") || "light";
    } catch {
      return "light";
    }
  });
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [announcements, setAnnouncements] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [plans, setPlans] = useState([]);
  const [planForm, setPlanForm] = useState(EMPTY_PLAN_FORM);
  const [editingPlanId, setEditingPlanId] = useState(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [removingPlanId, setRemovingPlanId] = useState(null);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState("");
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [subscriptionsLoading, setSubscriptionsLoading] = useState(false);
  const [subscriptionsError, setSubscriptionsError] = useState("");
  const [restaurantSearch, setRestaurantSearch] = useState("");
  const [granting, setGranting] = useState(false);
  const [emailOwnerTarget, setEmailOwnerTarget] = useState(null);
  const [ownerEmailForm, setOwnerEmailForm] = useState({ subject: "", message: "" });
  const [sendingOwnerEmail, setSendingOwnerEmail] = useState(false);
  const [ownerEmailError, setOwnerEmailError] = useState("");
  const [form, setForm] = useState({ title: "", message: "", startsAt: "", endsAt: "" });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [complianceForm, setComplianceForm] = useState(EMPTY_COMPLIANCE_FORM);
  const [complianceReport, setComplianceReport] = useState(null);
  const [complianceLoading, setComplianceLoading] = useState(false);
  const [complianceError, setComplianceError] = useState("");
  const [complianceExporting, setComplianceExporting] = useState("");
  const [deletionRequests, setDeletionRequests] = useState({ ownerDeletions: [], customerDeletions: [] });
  const [deletionRequestsLoading, setDeletionRequestsLoading] = useState(false);
  const [deletionRequestsError, setDeletionRequestsError] = useState("");

  const clearComplianceData = useCallback(() => {
    setComplianceForm(EMPTY_COMPLIANCE_FORM);
    setComplianceReport(null);
    setDeletionRequests({ ownerDeletions: [], customerDeletions: [] });
    setComplianceError("");
    setDeletionRequestsError("");
  }, []);
  function toggleTheme() {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    try {
      localStorage.setItem("texos-theme", nextTheme);
    } catch (storageError) {
      console.error("Could not persist the admin theme preference.", storageError);
    }
  }

  const themeToggle = <button
    type="button"
    className="admin-theme-toggle"
    aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
    title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
    onClick={toggleTheme}
  >{theme === "dark" ? "☀" : "☾"}</button>;

  const filteredRestaurants = restaurants.filter((restaurant) => {
    const query = restaurantSearch.trim().toLowerCase();
    return !query
      || String(restaurant.ownerPhone || "").toLowerCase().includes(query)
      || String(restaurant.ownerEmail || "").toLowerCase().includes(query);
  });
  const paidPlans = plans.filter((plan) => plan.active && !plan.trialPlan);

  const loadAnnouncements = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      setAnnouncements(await adminRequest("/api/admin/announcements", token));
    } catch (requestError) {
      setError(requestError.message || "Could not load announcements.");
      if ([401, 403].includes(requestError.status)) {
        setAuthenticated(false);
        clearComplianceData();
      }
    } finally {
      setLoading(false);
    }
  }, [clearComplianceData, token]);

  const loadSubscriptions = useCallback(async () => {
    if (!token) return;
    setSubscriptionsLoading(true);
    setSubscriptionsError("");
    try {
      const [restaurantRows, availablePlans] = await Promise.all([
        adminRequest("/api/admin/subscriptions/restaurants", token),
        adminRequest("/api/admin/subscriptions/plans", token),
      ]);
      setRestaurants(restaurantRows);
      setPlans(availablePlans || []);
      const paidPlans = (availablePlans || []).filter((plan) => plan.active && !plan.trialPlan);
      setSelectedPlanId((current) => paidPlans.some((plan) => String(plan.id) === current)
        ? current
        : paidPlans.length ? String(paidPlans[0].id) : "");
      if (restaurantRows.length) {
        setSelectedRestaurantId((current) => current || String(restaurantRows[0].restaurantId));
      }
    } catch (requestError) {
      setSubscriptionsError(requestError.message || "Could not load restaurant subscriptions.");
      if ([401, 403].includes(requestError.status)) {
        setAuthenticated(false);
        clearComplianceData();
      }
    } finally {
      setSubscriptionsLoading(false);
    }
  }, [clearComplianceData, token]);

  const loadDeletionRequests = useCallback(async () => {
    if (!token) return;
    setDeletionRequestsLoading(true);
    setDeletionRequestsError("");
    try {
      const result = await adminRequest("/api/admin/compliance/deletion-requests", token);
      setDeletionRequests({
        ownerDeletions: result?.ownerDeletions || [],
        customerDeletions: result?.customerDeletions || [],
      });
    } catch (requestError) {
      setDeletionRequestsError(requestError.message || "Could not load deletion requests.");
      if ([401, 403].includes(requestError.status)) {
        setAuthenticated(false);
        clearComplianceData();
      }
    } finally {
      setDeletionRequestsLoading(false);
    }
  }, [clearComplianceData, token]);

  useEffect(() => {
    let active = true;
    adminRequest("/api/admin/auth/session", false)
      .then(() => {
        if (active) setAuthenticated(true);
      })
      .catch(() => {
        if (active) setAuthenticated(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!authenticated) return undefined;
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        loadAnnouncements();
        loadSubscriptions();
        loadDeletionRequests();
      }
      return undefined;
    });
    return () => {
      active = false;
    };
  }, [authenticated, loadAnnouncements, loadSubscriptions, loadDeletionRequests]);

  async function login(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await adminRequest("/api/admin/auth/login", false, {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      setAuthenticated(true);
      setPassword("");
      navigate("/texos-admin", { replace: true });
    } catch (requestError) {
      setAuthenticated(false);
      setError(requestError.message || "Admin login failed.");
    } finally {
      setSaving(false);
    }
  }

  async function createAnnouncement(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await adminRequest("/api/admin/announcements", token, {
        method: "POST",
        body: JSON.stringify({
          ...form,
          startsAt: form.startsAt || null,
          endsAt: form.endsAt || null,
        }),
      });
      setForm({ title: "", message: "", startsAt: "", endsAt: "" });
      setNotice("Announcement published.");
      await loadAnnouncements();
    } catch (requestError) {
      setError(requestError.message || "Could not publish announcement.");
    } finally {
      setSaving(false);
    }
  }

  async function setActive(announcement, active) {
    setError("");
    try {
      await adminRequest(`/api/admin/announcements/${announcement.id}/status?active=${active}`, token, { method: "PUT" });
      await loadAnnouncements();
    } catch (requestError) {
      setError(requestError.message || "Could not update announcement.");
    }
  }

  async function deleteAnnouncement(announcement) {
    if (!window.confirm(`Delete "${announcement.title}"?`)) return;
    setError("");
    try {
      await adminRequest(`/api/admin/announcements/${announcement.id}`, token, { method: "DELETE" });
      setAnnouncements((current) => current.filter((entry) => entry.id !== announcement.id));
      setNotice("Announcement deleted.");
    } catch (requestError) {
      setError(requestError.message || "Could not delete announcement.");
    }
  }

  async function grantSubscription(event) {
    event.preventDefault();
    if (!selectedRestaurantId || !selectedPlanId) return;
    setGranting(true);
    setSubscriptionsError("");
    setNotice("");
    try {
      await adminRequest(`/api/admin/subscriptions/restaurants/${selectedRestaurantId}/grant`, token, {
        method: "POST",
        body: JSON.stringify({ planId: Number(selectedPlanId) }),
      });
      setNotice("Subscription granted without payment.");
      await loadSubscriptions();
    } catch (requestError) {
      setSubscriptionsError(requestError.message || "Could not grant the subscription.");
    } finally {
      setGranting(false);
    }
  }

  async function cancelSubscription(restaurant) {
    if (!window.confirm(`Cancel ${restaurant.restaurantName}'s current subscription?`)) return;
    setSubscriptionsError("");
    setNotice("");
    try {
      await adminRequest(`/api/admin/subscriptions/restaurants/${restaurant.restaurantId}/cancel`, token, { method: "PUT" });
      setNotice("Subscription cancelled. Access to the restaurant workspace is blocked.");
      await loadSubscriptions();
    } catch (requestError) {
      setSubscriptionsError(requestError.message || "Could not cancel the subscription.");
    }
  }

  async function sendOwnerEmail(event) {
    event.preventDefault();
    if (!emailOwnerTarget) return;
    setSendingOwnerEmail(true);
    setOwnerEmailError("");
    try {
      await adminRequest(`/api/admin/owners/${emailOwnerTarget.ownerId}/email`, token, {
        method: "POST",
        body: JSON.stringify(ownerEmailForm),
      });
      setNotice(`Email sent to ${emailOwnerTarget.ownerEmail}.`);
      setEmailOwnerTarget(null);
      setOwnerEmailForm({ subject: "", message: "" });
    } catch (requestError) {
      setOwnerEmailError(requestError.message || "Could not send the owner email.");
      if ([401, 403].includes(requestError.status)) {
        setAuthenticated(false);
      }
    } finally {
      setSendingOwnerEmail(false);
    }
  }

  function editPlan(plan) {
    setEditingPlanId(plan.id);
    setPlanForm({
      name: plan.name,
      description: plan.description || "",
      price: String(plan.price),
      durationDays: String(plan.durationDays),
      trialPlan: Boolean(plan.trialPlan),
      active: Boolean(plan.active),
    });
  }

  function cancelPlanEdit() {
    setEditingPlanId(null);
    setPlanForm(EMPTY_PLAN_FORM);
  }

  async function savePlan(event) {
    event.preventDefault();
    setSavingPlan(true);
    setSubscriptionsError("");
    setNotice("");
    try {
      await adminRequest(
        editingPlanId ? `/api/admin/subscriptions/plans/${editingPlanId}` : "/api/admin/subscriptions/plans",
        token,
        {
          method: editingPlanId ? "PUT" : "POST",
          body: JSON.stringify({
            ...planForm,
            price: Number(planForm.price),
            durationDays: Number(planForm.durationDays),
          }),
        },
      );
      setNotice(editingPlanId ? "Subscription plan updated." : "Subscription plan created.");
      cancelPlanEdit();
      await loadSubscriptions();
    } catch (requestError) {
      setSubscriptionsError(requestError.message || "Could not save the subscription plan.");
      if ([401, 403].includes(requestError.status)) {
        setAuthenticated(false);
      }
    } finally {
      setSavingPlan(false);
    }
  }

  async function removePlan(plan) {
    if (!window.confirm(`Remove "${plan.name}"? Plans already used by subscriptions will be deactivated instead.`)) return;
    setRemovingPlanId(plan.id);
    setSubscriptionsError("");
    setNotice("");
    try {
      const result = await adminRequest(`/api/admin/subscriptions/plans/${plan.id}`, token, { method: "DELETE" });
      setNotice(result?.deleted ? "Subscription plan removed." : "Subscription plan is in use and has been deactivated.");
      if (editingPlanId === plan.id) cancelPlanEdit();
      await loadSubscriptions();
    } catch (requestError) {
      setSubscriptionsError(requestError.message || "Could not remove the subscription plan.");
      if ([401, 403].includes(requestError.status)) {
        setAuthenticated(false);
      }
    } finally {
      setRemovingPlanId(null);
    }
  }

  async function searchComplianceData(event) {
    event.preventDefault();
    if (!Object.values(complianceForm).some((value) => value.trim())) {
      setComplianceError("Enter at least one search field.");
      setComplianceReport(null);
      return;
    }
    setComplianceLoading(true);
    setComplianceError("");
    setComplianceReport(null);
    try {
      setComplianceReport(await adminRequest("/api/admin/compliance/search", token, {
        method: "POST",
        body: JSON.stringify(complianceForm),
      }));
    } catch (requestError) {
      setComplianceError(requestError.message || "Could not search compliance data.");
      if ([401, 403].includes(requestError.status)) {
        setAuthenticated(false);
        clearComplianceData();
      }
    } finally {
      setComplianceLoading(false);
    }
  }

  async function downloadComplianceExport(format) {
    setComplianceExporting(format);
    setComplianceError("");
    try {
      const response = await apiFetch(`/api/admin/compliance/export/${format}`, {
        method: "POST",
        headers: {
          Accept: format === "pdf" ? "application/pdf" : "text/csv",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(complianceForm),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        const error = new Error(data.message || `Export failed (HTTP ${response.status}).`);
        error.status = response.status;
        throw error;
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `texos-compliance-export.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (requestError) {
      setComplianceError(requestError.message || `Could not export ${format.toUpperCase()}.`);
      if ([401, 403].includes(requestError.status)) {
        setAuthenticated(false);
        clearComplianceData();
      }
    } finally {
      setComplianceExporting("");
    }
  }

  async function logout() {
    try {
      await adminRequest("/api/admin/auth/logout", authenticated, { method: "POST" });
      setAuthenticated(false);
      setAnnouncements([]);
      clearComplianceData();
      navigate("/texos-admin/login", { replace: true });
    } catch (requestError) {
      setError(requestError.message || "Could not sign out securely.");
    }
  }

  if (!authenticated) {
    return <main className="admin-login-page" data-theme={theme}>
      {themeToggle}
      <form className="admin-login-card" onSubmit={login}>
        <img className="admin-brand-mark" src="/favicon.png" alt="TexOS" />
        <p className="admin-eyebrow">TEXOS ADMINISTRATION</p>
        <h1>Admin sign in</h1>
        <p>Sign in to publish platform announcements for restaurant owners.</p>
        {error && <div className="admin-alert error" role="alert">{error}</div>}
        <label>Username<input autoComplete="username" required value={username} onChange={(event) => setUsername(event.target.value)} /></label>
        <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
        <button type="submit" disabled={saving}>{saving ? "Signing in…" : "Sign in"}</button>
      </form>
    </main>;
  }

  return <main className="admin-page" data-theme={theme}>
    <header className="admin-header"><div><img className="admin-brand-mark" src="/favicon.png" alt="TexOS" /><div><p className="admin-eyebrow">TEXOS PLATFORM</p><h1>Welcome Admin, Md Sohail (Founder of TexOS)</h1></div></div><div className="admin-header-actions">{themeToggle}<button type="button" className="admin-secondary-button" onClick={() => document.getElementById("admin-compliance-export")?.scrollIntoView({ behavior: "smooth" })}>Export Compliance Data</button><button type="button" className="admin-secondary-button" onClick={logout}>Sign out</button></div></header>
    <nav className="admin-section-nav" aria-label="Admin sections">
      <a href="#admin-subscriptions">Subscriptions</a>
      <a href="#admin-plans">Subscription plans</a>
      <a href="#admin-announcement-form">Publish announcement</a>
      <a href="#admin-announcements">Announcements</a>
      <a href="#admin-compliance-export">Compliance export</a>
      <a href="#admin-owner-deletions">Owner deletions</a>
      <a href="#admin-customer-deletions">Customer deletions</a>
    </nav>
    {error && <div className="admin-alert error" role="alert">{error}</div>}
    {notice && <div className="admin-alert success" role="status">{notice}</div>}
    <section className="admin-card" id="admin-subscriptions">
      <div className="admin-list-heading"><div><h2>Restaurant subscriptions</h2><p>Subscription status and expiry for all active restaurant workspaces.</p></div><div className="admin-list-tools"><input type="search" aria-label="Search owner phone or email" placeholder="Search phone or email" value={restaurantSearch} onChange={(event) => setRestaurantSearch(event.target.value)} /><button type="button" className="admin-secondary-button" disabled={subscriptionsLoading} onClick={loadSubscriptions}>Refresh</button></div></div>
      {subscriptionsError && <div className="admin-alert error" role="alert">{subscriptionsError}</div>}
      <form className="admin-form admin-grant-form" onSubmit={grantSubscription}>
        <label>Restaurant<select required value={selectedRestaurantId} onChange={(event) => setSelectedRestaurantId(event.target.value)}><option value="">Select a restaurant</option>{restaurants.map((restaurant) => <option key={restaurant.restaurantId} value={restaurant.restaurantId}>{restaurant.restaurantName} · {restaurant.ownerName}</option>)}</select></label>
        <label>Paid plan<select required value={selectedPlanId} onChange={(event) => setSelectedPlanId(event.target.value)}><option value="">Select a plan</option>{paidPlans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name} · ₹{Number(plan.price).toLocaleString("en-IN")} / {plan.durationDays} days</option>)}</select></label>
        <button type="submit" disabled={granting || subscriptionsLoading || !restaurants.length || !paidPlans.length}>{granting ? "Granting…" : "Grant without payment"}</button>
      </form>
      {subscriptionsLoading ? <p className="admin-empty">Loading restaurant subscriptions…</p> : restaurants.length === 0 ? <p className="admin-empty">No active restaurant accounts found.</p> : filteredRestaurants.length === 0 ? <p className="admin-empty">No restaurants match that phone number or email.</p> : <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>RESTAURANT</th><th>OWNER</th><th>EMAIL</th><th>MOBILE</th><th>SUBSCRIPTION</th><th>EXPIRES</th><th>ACTION</th></tr></thead><tbody>
        {filteredRestaurants.map((restaurant) => <tr key={restaurant.restaurantId}><td><button type="button" className="admin-restaurant-link" onClick={() => navigate(`/texos-admin/client-data/${restaurant.restaurantId}`)}>{restaurant.restaurantName}</button></td><td>{restaurant.ownerName}</td><td>{restaurant.ownerEmail || "—"}</td><td>{restaurant.ownerPhone || "—"}</td><td><span className={restaurant.subscriptionActive ? "admin-subscription-active" : "admin-subscription-inactive"}>{restaurant.subscriptionActive ? `${restaurant.subscriptionStatus} · ${restaurant.planName}` : restaurant.subscriptionStatus}</span></td><td>{restaurant.subscriptionActive ? `${restaurant.daysUntilExpiry} day${restaurant.daysUntilExpiry === 1 ? "" : "s"}` : "—"}</td><td><div className="admin-plan-actions">{restaurant.ownerEmail && <button type="button" className="admin-secondary-button" onClick={() => { setEmailOwnerTarget(restaurant); setOwnerEmailError(""); }}>Email owner</button>}{restaurant.subscriptionActive && <button type="button" className="admin-delete-button" onClick={() => cancelSubscription(restaurant)}>Cancel</button>}</div></td></tr>)}
      </tbody></table></div>}
    </section>
    <section className="admin-card" id="admin-plans">
      <div className="admin-list-heading">
        <div><h2>Manage Subscription Plans</h2><p>Add plans, adjust pricing, or deactivate plans already used by subscriptions.</p></div>
        <button type="button" className="admin-secondary-button" disabled={subscriptionsLoading} onClick={loadSubscriptions}>Refresh plans</button>
      </div>
      <form className="admin-form admin-plan-form" onSubmit={savePlan}>
        <label>Name<input required maxLength="100" value={planForm.name} onChange={(event) => setPlanForm({ ...planForm, name: event.target.value })} /></label>
        <label>Description<textarea maxLength="500" rows="2" value={planForm.description} onChange={(event) => setPlanForm({ ...planForm, description: event.target.value })} /></label>
        <label>Price (₹)<input required type="number" min="0" step="0.01" value={planForm.price} onChange={(event) => setPlanForm({ ...planForm, price: event.target.value })} /></label>
        <label>Duration in Days<input required type="number" min="1" step="1" value={planForm.durationDays} onChange={(event) => setPlanForm({ ...planForm, durationDays: event.target.value })} /></label>
        <div className="admin-plan-checkboxes">
          <label className="admin-plan-checkbox"><input type="checkbox" checked={planForm.trialPlan} onChange={(event) => setPlanForm({ ...planForm, trialPlan: event.target.checked })} /> Trial plan</label>
          <label className="admin-plan-checkbox"><input type="checkbox" checked={planForm.active} onChange={(event) => setPlanForm({ ...planForm, active: event.target.checked })} /> Active</label>
        </div>
        <div className="admin-plan-form-actions">
          <button type="submit" disabled={savingPlan}>{savingPlan ? "Saving…" : editingPlanId ? "Save changes" : "Add plan"}</button>
          {editingPlanId && <button type="button" className="admin-secondary-button" onClick={cancelPlanEdit}>Cancel edit</button>}
        </div>
      </form>
      {subscriptionsLoading ? <p className="admin-empty">Loading subscription plans…</p> : plans.length === 0 ? <p className="admin-empty">No subscription plans have been created.</p> : <div className="admin-table-wrap"><table className="admin-table admin-plan-table"><thead><tr><th>NAME</th><th>PRICE</th><th>DURATION</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>
        {plans.map((plan) => <tr key={plan.id}><td>{plan.name}</td><td>₹{Number(plan.price).toLocaleString("en-IN")}</td><td>{plan.durationDays} days</td><td><span className={plan.active ? "admin-subscription-active" : "admin-subscription-inactive"}>{plan.active ? "Active" : "Inactive"}</span></td><td><div className="admin-plan-actions"><button type="button" className="admin-secondary-button" onClick={() => editPlan(plan)}>Edit</button><button type="button" className="admin-delete-button" disabled={removingPlanId === plan.id} onClick={() => removePlan(plan)}>{removingPlanId === plan.id ? "Removing…" : plan.active ? "Remove / Deactivate" : "Remove"}</button></div></td></tr>)}
      </tbody></table></div>}
    </section>
    <section className="admin-card" id="admin-announcement-form">
      <h2>Publish announcement</h2>
      <p>Active announcements are shown to restaurant owners in their dashboard notifications.</p>
      <form className="admin-form" onSubmit={createAnnouncement}>
        <label>Title<input required maxLength="160" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
        <label>Message<textarea required maxLength="4000" rows="4" value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} /></label>
        <label>Starts at (optional)<input type="datetime-local" value={form.startsAt} onChange={(event) => setForm({ ...form, startsAt: event.target.value })} /></label>
        <label>Ends at (optional)<input type="datetime-local" value={form.endsAt} onChange={(event) => setForm({ ...form, endsAt: event.target.value })} /></label>
        <button type="submit" disabled={saving}>{saving ? "Publishing…" : "Publish announcement"}</button>
      </form>
    </section>
    <section className="admin-card" id="admin-announcements">
      <div className="admin-list-heading"><div><h2>All announcements</h2><p>Scheduled, active and expired platform notices.</p></div><button type="button" className="admin-secondary-button" disabled={loading} onClick={loadAnnouncements}>Refresh</button></div>
      {loading ? <p className="admin-empty">Loading announcements…</p> : announcements.length === 0 ? <p className="admin-empty">No announcements have been created.</p> : <div className="admin-announcements">
        {announcements.map((announcement) => <article key={announcement.id}>
          <div><strong>{announcement.title}</strong><p>{announcement.message}</p><small>{announcement.startsAt ? `From ${new Date(announcement.startsAt).toLocaleString()}` : "Starts immediately"}{announcement.endsAt ? ` · Until ${new Date(announcement.endsAt).toLocaleString()}` : ""}</small></div>
          <div className="admin-announcement-actions"><span className={announcement.active ? "active" : ""}>{announcement.active ? "Active" : "Inactive"}</span><button type="button" className="admin-secondary-button" onClick={() => setActive(announcement, !announcement.active)}>{announcement.active ? "Deactivate" : "Activate"}</button><button type="button" className="admin-delete-button" onClick={() => deleteAnnouncement(announcement)}>Delete</button></div>
        </article>)}
      </div>}
    </section>
    <section className="admin-card" id="admin-compliance-export">
      <h2>Compliance Data Export</h2>
      <p>Search owner, restaurant, customer, order, bill, and loyalty records, including deletion and anonymization status.</p>
      <form className="admin-form admin-compliance-form" onSubmit={searchComplianceData}>
        <div className="admin-compliance-sections">
          <fieldset className="admin-compliance-section">
            <legend>Customer Details</legend>
            <div className="admin-compliance-section-fields">
              <label>Customer Name<input value={complianceForm.customerName} onChange={(event) => setComplianceForm({ ...complianceForm, customerName: event.target.value })} /></label>
              <label>Customer Email (optional)<input type="email" value={complianceForm.customerEmail} onChange={(event) => setComplianceForm({ ...complianceForm, customerEmail: event.target.value })} /></label>
              <label>Customer Phone (optional)<input type="tel" value={complianceForm.customerPhone} onChange={(event) => setComplianceForm({ ...complianceForm, customerPhone: event.target.value })} /></label>
            </div>
          </fieldset>
          <fieldset className="admin-compliance-section">
            <legend>Owner &amp; Restaurant Details</legend>
            <div className="admin-compliance-section-fields">
              <label>Owner Name<input value={complianceForm.ownerName} onChange={(event) => setComplianceForm({ ...complianceForm, ownerName: event.target.value })} /></label>
              <label>Owner Email (optional)<input type="email" value={complianceForm.ownerEmail} onChange={(event) => setComplianceForm({ ...complianceForm, ownerEmail: event.target.value })} /></label>
              <label>Owner Phone (optional)<input type="tel" value={complianceForm.ownerPhone} onChange={(event) => setComplianceForm({ ...complianceForm, ownerPhone: event.target.value })} /></label>
              <label>Restaurant / Cafe Name (optional)<input value={complianceForm.restaurantName} onChange={(event) => setComplianceForm({ ...complianceForm, restaurantName: event.target.value })} /></label>
            </div>
          </fieldset>
        </div>
        <button type="submit" disabled={complianceLoading}>{complianceLoading ? "Generating…" : "Generate"}</button>
      </form>
      <p className="admin-timestamp-note">Deletion timestamps are shown in your local timezone.</p>
      {complianceError && <div className="admin-alert error" role="alert">{complianceError}</div>}
      {complianceReport && <div className="admin-compliance-result" role="status">
        {complianceReport.summary.totalMatchedRecords === 0
          ? <p>No matching compliance records were found.</p>
          : <><p>Matched {complianceReport.summary.totalMatchedRecords} records: {complianceReport.summary.ownerCount} owners, {complianceReport.summary.restaurantCount} restaurants, {complianceReport.summary.customerCount} customers, {complianceReport.summary.orderCount} orders, {complianceReport.summary.billCount} bills, and {complianceReport.summary.loyaltyAccountCount} loyalty accounts.</p>
            <div className="admin-compliance-actions">
              <button type="button" className="admin-secondary-button" disabled={Boolean(complianceExporting)} onClick={() => downloadComplianceExport("pdf")}>{complianceExporting === "pdf" ? "Exporting PDF…" : "Export in PDF"}</button>
              <button type="button" className="admin-secondary-button" disabled={Boolean(complianceExporting)} onClick={() => downloadComplianceExport("csv")}>{complianceExporting === "csv" ? "Exporting CSV…" : "Export CSV"}</button>
            </div></>}
      </div>}
    </section>
    <section className="admin-card" id="admin-owner-deletions">
      <div className="admin-list-heading"><div><h2>Owner Deletion Requests</h2><p>PII erasure and registration-metadata retention countdowns.</p></div><button type="button" className="admin-secondary-button" disabled={deletionRequestsLoading} onClick={loadDeletionRequests}>{deletionRequestsLoading ? "Refreshing…" : "Refresh"}</button></div>
      {deletionRequestsError && <div className="admin-alert error" role="alert">{deletionRequestsError}</div>}
      {deletionRequestsLoading ? <p className="admin-empty">Loading owner deletion requests…</p> : deletionRequests.ownerDeletions.length === 0 ? <p className="admin-empty">No owner deletion requests found.</p> : <div className="admin-table-wrap"><table className="admin-table admin-compliance-table"><thead><tr><th>OWNER</th><th>EMAIL</th><th>PHONE</th><th>RESTAURANTS</th><th>DELETED</th><th>STATUS</th><th>PII ERASURE</th><th>METADATA PURGE</th></tr></thead><tbody>
        {deletionRequests.ownerDeletions.map((request) => <tr key={request.ownerId}><td>{request.name || "—"}</td><td>{request.email || "—"}</td><td>{request.phone || "—"}</td><td>{request.restaurantNames?.join(", ") || "—"}</td><td>{request.deletedAt ? new Date(request.deletedAt).toLocaleString() : "—"}</td><td>{request.anonymizedAt ? "PII Anonymized" : "Pending Erasure"}</td><td>{request.anonymizedAt ? "Complete" : `${request.daysRemainingPiiErasure} days`}</td><td>{request.daysRemainingMetadataPurge} days</td></tr>)}
      </tbody></table></div>}
    </section>
    <section className="admin-card" id="admin-customer-deletions">
      <div className="admin-list-heading"><div><h2>Customer Deletion Requests</h2><p>Customer profile erasure status and countdown.</p></div><button type="button" className="admin-secondary-button" disabled={deletionRequestsLoading} onClick={loadDeletionRequests}>{deletionRequestsLoading ? "Refreshing…" : "Refresh"}</button></div>
      {deletionRequestsError && <div className="admin-alert error" role="alert">{deletionRequestsError}</div>}
      {deletionRequestsLoading ? <p className="admin-empty">Loading customer deletion requests…</p> : deletionRequests.customerDeletions.length === 0 ? <p className="admin-empty">No customer deletion requests found.</p> : <div className="admin-table-wrap"><table className="admin-table admin-compliance-table"><thead><tr><th>CUSTOMER</th><th>PHONE</th><th>EMAIL</th><th>RESTAURANT</th><th>DELETED</th><th>STATUS</th><th>PII ERASURE</th></tr></thead><tbody>
        {deletionRequests.customerDeletions.map((request) => <tr key={request.customerId}><td>{request.name || "—"}</td><td>{request.phone || "—"}</td><td>{request.email || "—"}</td><td>{request.restaurantName || "—"}</td><td>{request.deletedAt ? new Date(request.deletedAt).toLocaleString() : "—"}</td><td>{request.anonymizedAt ? "PII Anonymized" : "Pending Erasure"}</td><td>{request.anonymizedAt ? "Complete" : `${request.daysRemainingPiiErasure} days`}</td></tr>)}
      </tbody></table></div>}
    </section>
    {emailOwnerTarget && <div className="admin-modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !sendingOwnerEmail) setEmailOwnerTarget(null);
    }}>
      <section className="admin-modal admin-card" role="dialog" aria-modal="true" aria-labelledby="admin-email-owner-title">
        <div className="admin-list-heading">
          <div><h2 id="admin-email-owner-title">Email Owner</h2><p>Send to {emailOwnerTarget.ownerName} at {emailOwnerTarget.ownerEmail}.</p></div>
          <button type="button" className="admin-secondary-button" disabled={sendingOwnerEmail} onClick={() => setEmailOwnerTarget(null)}>Close</button>
        </div>
        {ownerEmailError && <div className="admin-alert error" role="alert">{ownerEmailError}</div>}
        <form className="admin-form admin-owner-email-form" onSubmit={sendOwnerEmail}>
          <label>Subject<input required maxLength="200" value={ownerEmailForm.subject} onChange={(event) => setOwnerEmailForm({ ...ownerEmailForm, subject: event.target.value })} /></label>
          <label>Message<textarea required maxLength="10000" rows="6" value={ownerEmailForm.message} onChange={(event) => setOwnerEmailForm({ ...ownerEmailForm, message: event.target.value })} /></label>
          <button type="submit" disabled={sendingOwnerEmail}>{sendingOwnerEmail ? "Sending…" : "Send email"}</button>
        </form>
      </section>
    </div>}
  </main>;
}
