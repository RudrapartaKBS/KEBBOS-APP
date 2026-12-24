import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Keyboard,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

const API_ORIGIN = (process.env.EXPO_PUBLIC_KEBBOS_POS_URL || "https://kebbos-shared-pos-staging.up.railway.app").replace(/\/$/, "");
const IMAGE_FALLBACK_ORIGIN = "https://kebbos-app-preview.chaudharyraveena578.chatgpt.site";
const GREEN = "#086b48";
const DEEP_GREEN = "#064b34";
const MIST = "#eff5f1";
const LINE = "#e5e8e6";
const INK = "#171a18";
const MUTED = "#6b736e";

const fallbackImage = (item) => {
  const name = (item?.name || "").toLowerCase();
  const map = [
    ["muffin", "01-classic-muffin-deal.jpg"], ["toast", "05-breakfast-toasties.jpg"],
    ["croissant", "06-warm-croissants.jpg"], ["lamb", "11-spiced-lamb.jpg"],
    ["falafel", "12-classic-falafel.jpg"], ["paneer", "14-tandoori-paneer-lunch.jpg"],
    ["chicken", "10-chargrilled-chicken.jpg"], ["kebab", "10-chargrilled-chicken.jpg"],
    ["bowl", "24-flame-grilled-chicken-bowl.jpg"], ["coffee", "28-fresh-coffee.jpg"],
    ["latte", "coffee-latte.jpg"], ["cappuccino", "coffee-cappuccino.jpg"],
    ["long black", "coffee-long-black.jpg"], ["iced", "coffee-iced-latte.jpg"],
    ["cola", "29-coca-cola-classic.jpg"], ["sprite", "31-sprite.jpg"],
    ["fanta", "32-fanta-orange.jpg"], ["water", "35-still-water.jpg"],
  ];
  const file = map.find(([word]) => name.includes(word))?.[1] || "15-two-person-duo.jpg";
  return `${IMAGE_FALLBACK_ORIGIN}/assets/menu-single/${file}`;
};

const imageFor = (item) => {
  if (item?.imageUrl) {
    try { return new URL(item.imageUrl, API_ORIGIN).toString(); } catch {}
  }
  return fallbackImage(item);
};

const money = (cents) => new Intl.NumberFormat("en-AU", {
  style: "currency", currency: "AUD", minimumFractionDigits: 2,
}).format((Number(cents) || 0) / 100);

async function api(path, method = "GET", body) {
  const headers = method === "GET" ? { Accept: "application/json" } : {
    Accept: "application/json",
    "Content-Type": "application/json",
    Origin: API_ORIGIN,
  };
  const response = await fetch(`${API_ORIGIN}${path}`, {
    method, headers, credentials: "include",
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  let data;
  try { data = await response.json(); } catch { data = {}; }
  if (!response.ok) throw new Error(data.error || `Could not connect to Kebbo's ordering service (${response.status}).`);
  return data;
}

function Brand() {
  return (
    <View style={styles.brand}>
      <View style={styles.brandMark}><Text style={styles.brandK}>K</Text></View>
      <Text style={styles.brandWord}>Kebbo's</Text>
    </View>
  );
}

function TabButton({ icon, label, active, onPress, badge }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress} style={styles.tabButton}>
      <View style={[styles.tabIconBox, active && styles.tabIconActive]}>
        <Text style={[styles.tabIcon, active && styles.tabIconSelected]}>{icon}</Text>
        {badge > 0 && <View style={styles.tabBadge}><Text style={styles.tabBadgeText}>{badge}</Text></View>}
      </View>
      <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{label}</Text>
    </Pressable>
  );
}

function ProductCard({ item, onAdd, onOpen }) {
  return (
    <View style={styles.productCard}>
      <Pressable accessibilityRole="button" accessibilityLabel={`View ${item.name}`} onPress={() => onOpen(item)}>
        <View style={styles.productImageWrap}>
          <Image source={{ uri: imageFor(item) }} style={styles.productImage} resizeMode="cover" />
          <View style={styles.imageFade} />
        </View>
      </Pressable>
      <View style={styles.productDetails}>
        <Pressable onPress={() => onOpen(item)}><Text numberOfLines={1} style={styles.productName}>{item.name}</Text></Pressable>
        <Text style={styles.productPrice}>{money(item.price)}</Text>
        {!!item.description && <Text numberOfLines={2} style={styles.productDescription}>{item.description}</Text>}
        <Pressable accessibilityRole="button" accessibilityLabel={`Add ${item.name} to bag`} onPress={() => onAdd(item)} style={styles.addButton}>
          <Text style={styles.addPlus}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function App() {
  const [menu, setMenu] = useState([]);
  const [stores, setStores] = useState([]);
  const [orders, setOrders] = useState([]);
  const [popularIds, setPopularIds] = useState([]);
  const [bag, setBag] = useState([]);
  const [tab, setTab] = useState("Menu");
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [selectedStore, setSelectedStore] = useState("hoppers-crossing");
  const [selectedItem, setSelectedItem] = useState(null);
  const [selectedOptions, setSelectedOptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState("");
  const [sessionReady, setSessionReady] = useState(false);

  const store = stores.find((entry) => entry.id === selectedStore) || stores[0];
  const selectedStoreName = store?.name || "Hoppers Crossing";
  const bagCount = bag.reduce((sum, line) => sum + line.qty, 0);
  const bagTotal = bag.reduce((sum, line) => {
    const item = menu.find((entry) => entry.id === line.id);
    const extras = (item?.options || []).filter((option) => line.optionIds.includes(option.id)).reduce((n, option) => n + option.price, 0);
    return sum + ((item?.price || 0) + extras) * line.qty;
  }, 0);
  const categoryOptions = useMemo(() => ["All", ...new Set(menu.filter((item) => item.active !== false).map((item) => item.category).filter(Boolean))], [menu]);

  const visibleMenu = useMemo(() => menu.filter((item) => {
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || `${item.name} ${item.category} ${item.description || ""}`.toLowerCase().includes(query);
    const matchesCategory = category === "All" || item.category.toLowerCase() === category.toLowerCase();
    return item.active !== false && matchesSearch && matchesCategory;
  }), [menu, search, category]);

  async function loadMenu(showSpinner = true) {
    if (showSpinner) setRefreshing(true);
    try {
      const data = await api("/api/customer/menu");
      setMenu(data.menu || []);
      setStores(data.stores || []);
      if (data.stores?.length && !data.stores.some((entry) => entry.id === selectedStore && entry.status === "open")) {
        const firstOpen = data.stores.find((entry) => entry.status === "open");
        if (firstOpen) setSelectedStore(firstOpen.id);
      }
      setMessage("");
      return true;
    } catch (error) {
      setMessage(error.message);
      return false;
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  async function loadOrders() {
    try { setOrders(await api("/api/customer/orders")); }
    catch (error) { setMessage(error.message); }
  }

  async function loadPopular(id = selectedStore) {
    try {
      const rows = await api(`/api/customer/popular?store=${encodeURIComponent(id)}`);
      setPopularIds((rows || []).map((row) => row.id));
    } catch { setPopularIds([]); }
  }

  useEffect(() => {
    let alive = true;
    (async () => {
      const ok = await loadMenu(false);
      if (!alive || !ok) return;
      try { await api("/api/customer/session", "POST", {}); setSessionReady(true); }
      catch (error) { if (alive) setMessage(error.message); }
      if (alive) { await loadPopular(); await loadOrders(); }
    })();
    return () => { alive = false; };
  }, []);

  useEffect(() => { if (stores.length) void loadPopular(selectedStore); }, [selectedStore]);

  function addToBag(item, optionIds = []) {
    const key = `${item.id}:${[...optionIds].sort((a, b) => a - b).join(",")}`;
    setBag((current) => {
      const found = current.find((line) => line.key === key);
      return found
        ? current.map((line) => line.key === key ? { ...line, qty: Math.min(99, line.qty + 1) } : line)
        : [...current, { key, id: item.id, optionIds, qty: 1 }];
    });
    setSelectedItem(null);
    setSelectedOptions([]);
  }

  function openItem(item) {
    setSelectedOptions([]);
    setSelectedItem(item);
  }

  function quickAdd(item) {
    if (item.options?.length) openItem(item);
    else addToBag(item);
  }

  function changeQty(key, amount) {
    setBag((current) => current.map((line) => line.key === key ? { ...line, qty: line.qty + amount } : line).filter((line) => line.qty > 0 && line.qty <= 99));
  }

  function toggleOption(option) {
    setSelectedOptions((current) => {
      if (current.includes(option.id)) return current.filter((value) => value !== option.id);
      const group = (option.group_name || "").toLowerCase();
      const multiSelect = !group || group === "sauce" || group === "sauces";
      if (multiSelect) return [...current, option.id];
      const sameGroupIds = (selectedItem?.options || []).filter((entry) => entry.group_name === option.group_name).map((entry) => entry.id);
      return [...current.filter((value) => !sameGroupIds.includes(value)), option.id];
    });
  }

  async function placeOrder() {
    if (!sessionReady) { setMessage("The customer session is still starting. Please try again in a moment."); return; }
    if (!store || store.status !== "open") { setMessage("This location is not taking orders yet."); return; }
    try {
      Keyboard.dismiss();
      setRefreshing(true);
      const result = await api("/api/customer/orders", "POST", {
        storeId: selectedStore,
        requestKey: `mobile-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        lines: bag.map(({ id, qty, optionIds }) => ({ id, qty, optionIds })),
      });
      setBag([]);
      setMessage(`${result.number || "Order placed"} sent to the staging kitchen.`);
      setTab("Orders");
      await loadOrders();
    } catch (error) { setMessage(error.message); }
    finally { setRefreshing(false); }
  }

  const title = tab === "Menu" ? "Menu" : tab === "Bag" ? "Your bag" : tab === "Orders" ? "Your orders" : "Rewards";
  const points = orders.reduce((sum, order) => sum + Math.round((order.lines || []).reduce((n, line) => n + line.price * line.qty, 0) / 10), 0);
  const popularMenu = menu.filter((item) => popularIds.includes(item.id) && item.active !== false);

  function menuScreen() {
    if (loading) return <View style={styles.loading}><ActivityIndicator color={GREEN} size="large" /><Text style={styles.loadingText}>Loading the menu.</Text></View>;
    return (
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scrollContent}>
        <Pressable accessibilityRole="button" onPress={() => setTab("Locations")} style={styles.locationBar}>
          <View style={styles.pinBubble}><Text style={styles.pinText}>?</Text></View>
          <View style={styles.locationCopy}><Text style={styles.eyebrow}>PICKUP � SELECTED LOCATION</Text><Text style={styles.locationName}>{selectedStoreName}</Text></View>
          <Text style={styles.changeText}>Change</Text><Text style={styles.chevron}>></Text>
        </Pressable>
        <View style={styles.sectionHeadingRow}><Text style={styles.screenTitle}>Menu</Text><Pressable onPress={() => void loadMenu(true)} style={styles.refreshButton}><Text style={styles.refreshText}>{refreshing ? "Refreshing." : "Refresh"}</Text></Pressable></View>
        <View style={styles.searchBox}><Text style={styles.searchGlyph}>?</Text><TextInput accessibilityLabel="Search the menu" value={search} onChangeText={setSearch} placeholder="Search the menu" placeholderTextColor="#78817b" style={styles.searchInput} returnKeyType="search" /></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
          {categoryOptions.map((entry) => <Pressable key={entry} onPress={() => setCategory(entry)} style={[styles.categoryPill, category === entry && styles.categoryPillActive]}><Text style={[styles.categoryText, category === entry && styles.categoryTextActive]}>{entry}</Text></Pressable>)}
        </ScrollView>
        {!search && category === "All" && popularMenu.length > 0 && <View style={styles.section}><View style={styles.sectionHeadingRow}><Text style={styles.sectionTitle}>Popular at this store</Text><Text style={styles.popularLabel}>FAVOURITES</Text></View><View style={styles.productGrid}>{popularMenu.slice(0, 4).map((item) => <ProductCard key={`popular-${item.id}`} item={item} onAdd={quickAdd} onOpen={openItem} />)}</View></View>}
        <View style={styles.section}><View style={styles.sectionHeadingRow}><Text style={styles.sectionTitle}>{category === "All" ? "Explore the menu" : category}</Text><Text style={styles.itemCount}>{visibleMenu.length} items</Text></View>
          {visibleMenu.length ? <View style={styles.productGrid}>{visibleMenu.map((item) => <ProductCard key={item.id} item={item} onAdd={quickAdd} onOpen={openItem} />)}</View> : <View style={styles.emptyCard}><Text style={styles.emptyTitle}>No items found</Text><Text style={styles.emptyText}>Try another category or search.</Text></View>}
        </View>
        <Text style={styles.disclaimer}>STAGING � Pickup orders go to the Kebbo's test ordering service. No payment is collected in this app.</Text>
      </ScrollView>
    );
  }

  function bagScreen() {
    if (!bag.length) return <View style={styles.emptyState}><View style={styles.emptyIcon}><Text style={styles.emptyIconText}>?</Text></View><Text style={styles.emptyTitle}>Your bag is empty</Text><Text style={styles.emptyText}>Add something fresh from the menu.</Text><Pressable onPress={() => setTab("Menu")} style={styles.primaryButton}><Text style={styles.primaryButtonText}>Browse the menu</Text></Pressable></View>;
    return <ScrollView contentContainerStyle={styles.pagePad}>{bag.map((line) => { const item = menu.find((entry) => entry.id === line.id); const options = (item?.options || []).filter((option) => line.optionIds.includes(option.id)); const unit = (item?.price || 0) + options.reduce((sum, option) => sum + option.price, 0); return <View key={line.key} style={styles.bagRow}><Image source={{ uri: imageFor(item) }} style={styles.bagImage} /><View style={styles.bagCopy}><Text style={styles.bagName}>{item?.name || "Unavailable item"}</Text><Text style={styles.bagPrice}>{money(unit * line.qty)}</Text>{options.map((option) => <Text key={option.id} style={styles.bagOption}>{option.name}{option.price ? ` � +${money(option.price)}` : ""}</Text>)}</View><View style={styles.quantity}><Pressable onPress={() => changeQty(line.key, -1)} style={styles.qtyButton}><Text style={styles.qtySymbol}>-</Text></Pressable><Text style={styles.qtyNumber}>{line.qty}</Text><Pressable onPress={() => changeQty(line.key, 1)} style={styles.qtyButton}><Text style={styles.qtySymbol}>+</Text></Pressable></View></View>; })}<View style={styles.totalRow}><Text style={styles.totalLabel}>Subtotal</Text><Text style={styles.totalPrice}>{money(bagTotal)}</Text></View><Text style={styles.deliveryNote}>Pickup � {selectedStoreName}</Text><Pressable disabled={refreshing || !sessionReady} onPress={() => void placeOrder()} style={[styles.primaryButton, (refreshing || !sessionReady) && styles.disabledButton]}><Text style={styles.primaryButtonText}>{refreshing ? "Sending order." : `Place pickup order � ${money(bagTotal)}`}</Text></Pressable><Text style={styles.disclaimer}>This is a staging order. No payment is collected.</Text></ScrollView>;
  }

  function ordersScreen() {
    if (!orders.length) return <View style={styles.emptyState}><View style={styles.emptyIcon}><Text style={styles.emptyIconText}>?</Text></View><Text style={styles.emptyTitle}>No orders yet</Text><Text style={styles.emptyText}>Your pickup orders will appear here.</Text><Pressable onPress={() => setTab("Menu")} style={styles.primaryButton}><Text style={styles.primaryButtonText}>Explore the menu</Text></Pressable></View>;
    return <ScrollView contentContainerStyle={styles.pagePad}>{orders.map((order) => <View key={order.id} style={styles.orderCard}><View style={styles.orderTop}><View><Text style={styles.orderNumber}>{order.number || `KB-${order.id}`}</Text><Text style={styles.orderDate}>{new Date(order.created_at).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short" })}</Text></View><Text style={styles.orderStatus}>{order.payment?.state === "paid" ? "PAID" : "RECEIVED"}</Text></View>{(order.lines || []).map((line, index) => <View key={`${order.id}-${index}`} style={styles.orderLine}><Text style={styles.orderItem}>{line.qty} x {line.name}</Text><Text style={styles.orderLineState}>{line.state || "Received"}</Text></View>)}</View>)}</ScrollView>;
  }

  function rewardsScreen() {
    return <ScrollView contentContainerStyle={styles.pagePad}><View style={styles.rewardsCard}><View style={styles.rewardStar}><Text style={styles.rewardStarText}>K</Text></View><Text style={styles.rewardsEyebrow}>KEBBO'S CLUB � PREVIEW</Text><Text style={styles.pointsValue}>{points}<Text style={styles.pointsUnit}> pts</Text></Text><Text style={styles.rewardsTitle}>Good food. Good perks.</Text><Text style={styles.rewardsCopy}>Your preview points are estimated from orders on this device.</Text><View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${Math.min(100, (points % 150) / 150 * 100)}%` }]} /></View><Text style={styles.nextReward}>{Math.max(0, 150 - (points % 150))} points to your next preview reward</Text></View><View style={styles.noticeCard}><Text style={styles.noticeTitle}>Rewards are in preview</Text><Text style={styles.noticeCopy}>Points are not connected to a live loyalty account and cannot be redeemed in store.</Text></View></ScrollView>;
  }

  function locationsScreen() {
    return <ScrollView contentContainerStyle={styles.pagePad}><Text style={styles.screenTitle}>Choose a location</Text>{stores.map((entry) => { const open = entry.status === "open"; return <Pressable key={entry.id} disabled={!open} onPress={() => { setSelectedStore(entry.id); setTab("Menu"); }} style={[styles.storeCard, selectedStore === entry.id && styles.storeCardSelected, !open && styles.storeCardClosed]}><View style={styles.storePin}><Text style={styles.pinText}>?</Text></View><View style={styles.storeCopy}><Text style={styles.storeName}>{entry.name}</Text>{entry.address ? <Text style={styles.storeAddress}>{entry.address}</Text> : null}<Text style={[styles.storeStatus, open && styles.storeStatusOpen]}>{open ? "Pickup available" : "Coming soon"}</Text></View>{selectedStore === entry.id && <Text style={styles.selectedMark}>�</Text>}</Pressable>; })}</ScrollView>;
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
      <View style={styles.appHeader}><Brand /><Pressable accessibilityRole="button" accessibilityLabel={`Bag, ${bagCount} items`} onPress={() => setTab("Bag")} style={styles.headerBag}><Text style={styles.headerBagIcon}>?</Text>{bagCount > 0 && <View style={styles.headerBagBadge}><Text style={styles.headerBagBadgeText}>{bagCount}</Text></View>}</Pressable></View>
      <View style={styles.titleStrip}><Text style={styles.titleStripText}>{title}</Text><View style={styles.stageBadge}><View style={styles.stageDot} /><Text style={styles.stageText}>STAGING</Text></View></View>
      {!!message && <View style={styles.messageBox}><Text style={styles.messageText}>{message}</Text><Pressable onPress={() => setMessage("")}><Text style={styles.dismissText}>x</Text></Pressable></View>}
      <View style={styles.mainContent}>
        {tab === "Menu" ? menuScreen() : tab === "Bag" ? bagScreen() : tab === "Orders" ? ordersScreen() : tab === "Rewards" ? rewardsScreen() : locationsScreen()}
      </View>
      {bagCount > 0 && tab !== "Bag" && <Pressable onPress={() => setTab("Bag")} style={styles.bagBar}><Text style={styles.bagBarCount}>{bagCount} {bagCount === 1 ? "item" : "items"}</Text><Text style={styles.bagBarTotal}>{money(bagTotal)}</Text><Text style={styles.bagBarAction}>View bag ></Text></Pressable>}
      <View style={styles.bottomTabs}>
        <TabButton icon="?" label="Menu" active={tab === "Menu"} onPress={() => setTab("Menu")} />
        <TabButton icon="?" label="Locations" active={tab === "Locations"} onPress={() => setTab("Locations")} />
        <TabButton icon="?" label="Bag" active={tab === "Bag"} onPress={() => setTab("Bag")} badge={bagCount} />
        <TabButton icon="?" label="Orders" active={tab === "Orders"} onPress={() => { setTab("Orders"); if (sessionReady) void loadOrders(); }} />
        <TabButton icon="?" label="Rewards" active={tab === "Rewards"} onPress={() => setTab("Rewards")} />
      </View>

      <Modal visible={Boolean(selectedItem)} animationType="slide" transparent onRequestClose={() => setSelectedItem(null)}>
        {selectedItem && <View style={styles.modalScrim}><View style={styles.itemModal}><Pressable accessibilityLabel="Close item details" onPress={() => setSelectedItem(null)} style={styles.modalClose}><Text style={styles.modalCloseText}>x</Text></Pressable><Image source={{ uri: imageFor(selectedItem) }} style={styles.modalImage} resizeMode="cover" /><ScrollView style={styles.modalScroll}><Text style={styles.modalCategory}>{selectedItem.category?.toUpperCase()}</Text><Text style={styles.modalTitle}>{selectedItem.name}</Text><Text style={styles.modalPrice}>{money(selectedItem.price)}</Text>{!!selectedItem.description && <Text style={styles.modalDescription}>{selectedItem.description}</Text>}{(selectedItem.options || []).length > 0 && <View style={styles.modalOptions}><Text style={styles.optionsHeading}>Choose options</Text>{selectedItem.options.map((option) => { const selected = selectedOptions.includes(option.id); return <Pressable key={option.id} onPress={() => toggleOption(option)} style={styles.optionRow}><Text style={styles.optionName}>{option.name}{option.price ? `  +${money(option.price)}` : ""}</Text><View style={[styles.optionCheck, selected && styles.optionCheckSelected]}>{selected && <Text style={styles.checkText}>�</Text>}</View></Pressable>; })}</View>}</ScrollView><View style={styles.modalBottom}><Pressable onPress={() => addToBag(selectedItem, selectedOptions)} style={styles.primaryButton}><Text style={styles.primaryButtonText}>Add to bag � {money(selectedItem.price + (selectedItem.options || []).filter((option) => selectedOptions.includes(option.id)).reduce((sum, option) => sum + option.price, 0))}</Text></Pressable></View></View></View>}
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#fff" },
  appHeader: { height: 60, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: LINE, backgroundColor: "#fff" },
  brand: { flexDirection: "row", alignItems: "center", gap: 6 },
  brandMark: { width: 28, height: 28, borderRadius: 8, backgroundColor: "#d51c2b", alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#ffca05" },
  brandK: { color: "#fff", fontSize: 20, lineHeight: 23, fontWeight: "900" },
  brandWord: { fontSize: 27, letterSpacing: -1.2, fontWeight: "800", color: DEEP_GREEN },
  headerBag: { width: 42, height: 42, borderRadius: 22, borderWidth: 1, borderColor: LINE, alignItems: "center", justifyContent: "center", position: "relative" },
  headerBagIcon: { fontSize: 25, color: INK, lineHeight: 30 },
  headerBagBadge: { position: "absolute", right: -3, top: -3, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: GREEN },
  headerBagBadgeText: { color: "#fff", fontSize: 10, fontWeight: "800" },
  titleStrip: { paddingHorizontal: 18, paddingTop: 11, paddingBottom: 8, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  titleStripText: { fontSize: 23, lineHeight: 29, fontWeight: "700", color: INK },
  stageBadge: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 12, paddingVertical: 5, paddingHorizontal: 9, backgroundColor: "#fff4dc" },
  stageDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#c48100" },
  stageText: { fontSize: 10, letterSpacing: 0.6, fontWeight: "700", color: "#79520b" },
  mainContent: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 18 },
  pagePad: { padding: 18, paddingBottom: 28 },
  locationBar: { minHeight: 62, marginTop: 5, paddingHorizontal: 12, paddingVertical: 9, flexDirection: "row", alignItems: "center", borderRadius: 16, borderWidth: 1, borderColor: LINE, backgroundColor: "#fff" },
  pinBubble: { width: 38, height: 38, marginRight: 10, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: MIST },
  pinText: { color: GREEN, fontSize: 23, lineHeight: 27 },
  locationCopy: { flex: 1 },
  eyebrow: { fontSize: 9, letterSpacing: 0.7, color: MUTED, marginBottom: 2 },
  locationName: { fontSize: 15, fontWeight: "700", color: DEEP_GREEN },
  changeText: { color: GREEN, fontSize: 12, fontWeight: "700" },
  chevron: { color: MUTED, marginLeft: 8, fontSize: 24, lineHeight: 25 },
  sectionHeadingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  screenTitle: { color: INK, fontSize: 22, fontWeight: "700", marginVertical: 14 },
  refreshButton: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 20, backgroundColor: MIST },
  refreshText: { color: GREEN, fontSize: 12, fontWeight: "700" },
  searchBox: { minHeight: 46, paddingHorizontal: 13, flexDirection: "row", alignItems: "center", gap: 9, backgroundColor: MIST, borderRadius: 13 },
  searchGlyph: { fontSize: 24, lineHeight: 27, color: GREEN },
  searchInput: { flex: 1, height: 44, color: INK, fontSize: 14, paddingVertical: 0 },
  categoryRow: { gap: 8, paddingVertical: 14 },
  categoryPill: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 22, backgroundColor: "#f4f6f4", borderWidth: 1, borderColor: "#eff1ef" },
  categoryPillActive: { backgroundColor: GREEN, borderColor: GREEN },
  categoryText: { color: INK, fontSize: 12, fontWeight: "600" },
  categoryTextActive: { color: "#fff" },
  section: { marginTop: 4, marginBottom: 12 },
  sectionTitle: { marginVertical: 8, fontSize: 17, fontWeight: "700", color: INK },
  popularLabel: { color: GREEN, backgroundColor: MIST, paddingVertical: 4, paddingHorizontal: 7, borderRadius: 10, fontSize: 9, letterSpacing: 0.5, fontWeight: "700" },
  itemCount: { color: MUTED, fontSize: 11 },
  productGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 13 },
  productCard: { width: "48.5%", borderWidth: 1, borderColor: LINE, borderRadius: 16, overflow: "hidden", backgroundColor: "#fff" },
  productImageWrap: { height: 142, backgroundColor: "#f0f1f0", position: "relative" },
  productImage: { width: "100%", height: "100%" },
  imageFade: { position: "absolute", bottom: 0, left: 0, right: 0, height: 26, backgroundColor: "rgba(0,0,0,0.03)" },
  productDetails: { minHeight: 93, padding: 9, paddingBottom: 11, position: "relative" },
  productName: { color: INK, fontSize: 13, lineHeight: 17, fontWeight: "700", paddingRight: 30 },
  productPrice: { marginTop: 3, fontSize: 13, color: INK, fontWeight: "600" },
  productDescription: { marginTop: 4, paddingRight: 2, fontSize: 10, lineHeight: 14, color: MUTED },
  addButton: { position: "absolute", top: -24, right: 8, width: 40, height: 40, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: GREEN, borderWidth: 3, borderColor: "#fff", elevation: 2 },
  addPlus: { color: "#fff", fontWeight: "700", fontSize: 27, lineHeight: 30, marginTop: -2 },
  emptyCard: { alignItems: "center", padding: 28, borderRadius: 14, backgroundColor: "#f7f8f7" },
  emptyTitle: { fontSize: 17, fontWeight: "700", color: INK, textAlign: "center" },
  emptyText: { marginTop: 7, color: MUTED, textAlign: "center", fontSize: 13, lineHeight: 19 },
  disclaimer: { marginTop: 18, color: MUTED, fontSize: 10, lineHeight: 15, textAlign: "center" },
  loading: { flex: 1, justifyContent: "center", alignItems: "center", gap: 12 },
  loadingText: { color: MUTED, fontSize: 13 },
  messageBox: { marginHorizontal: 16, marginBottom: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: "#fff4dc", flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  messageText: { flex: 1, fontSize: 11, color: "#75500d", lineHeight: 16 },
  dismissText: { paddingLeft: 8, color: "#75500d", fontSize: 22 },
  bagBar: { marginHorizontal: 12, marginBottom: 8, paddingHorizontal: 16, minHeight: 48, flexDirection: "row", alignItems: "center", borderRadius: 13, backgroundColor: DEEP_GREEN },
  bagBarCount: { color: "#fff", fontSize: 12, fontWeight: "600" },
  bagBarTotal: { color: "#fff", marginLeft: 8, fontSize: 13, fontWeight: "700" },
  bagBarAction: { color: "#fff", marginLeft: "auto", fontSize: 12, fontWeight: "700" },
  bottomTabs: { minHeight: 66, paddingBottom: 3, flexDirection: "row", justifyContent: "space-around", alignItems: "center", borderTopColor: LINE, borderTopWidth: 1, backgroundColor: "#fff" },
  tabButton: { width: "20%", alignItems: "center", justifyContent: "center", gap: 2 },
  tabIconBox: { minWidth: 34, height: 30, alignItems: "center", justifyContent: "center", borderRadius: 11, position: "relative" },
  tabIconActive: { backgroundColor: MIST },
  tabIcon: { fontSize: 21, lineHeight: 25, color: "#555d58" },
  tabIconSelected: { color: GREEN },
  tabBadge: { position: "absolute", right: -2, top: -2, minWidth: 15, height: 15, paddingHorizontal: 3, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: "#d51c2b" },
  tabBadgeText: { color: "#fff", fontSize: 9, fontWeight: "800" },
  tabLabel: { color: MUTED, fontSize: 9 },
  tabLabelActive: { color: GREEN, fontWeight: "700" },
  emptyState: { flex: 1, alignItems: "center", justifyContent: "center", padding: 28 },
  emptyIcon: { width: 74, height: 74, borderRadius: 40, backgroundColor: MIST, alignItems: "center", justifyContent: "center", marginBottom: 18 },
  emptyIconText: { color: GREEN, fontSize: 40, lineHeight: 45 },
  primaryButton: { marginTop: 16, minHeight: 49, paddingHorizontal: 18, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: GREEN },
  primaryButtonText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  disabledButton: { opacity: 0.55 },
  bagRow: { paddingVertical: 12, flexDirection: "row", alignItems: "center", gap: 10, borderBottomWidth: 1, borderBottomColor: LINE },
  bagImage: { width: 58, height: 58, borderRadius: 11, backgroundColor: MIST },
  bagCopy: { flex: 1 },
  bagName: { fontSize: 13, fontWeight: "700", color: INK },
  bagPrice: { marginTop: 3, fontSize: 12, color: INK },
  bagOption: { marginTop: 2, color: MUTED, fontSize: 10 },
  quantity: { flexDirection: "row", alignItems: "center", borderRadius: 20, backgroundColor: MIST },
  qtyButton: { width: 31, height: 34, alignItems: "center", justifyContent: "center" },
  qtySymbol: { color: GREEN, fontSize: 19, fontWeight: "700" },
  qtyNumber: { minWidth: 20, textAlign: "center", fontSize: 12, fontWeight: "700" },
  totalRow: { marginTop: 20, paddingVertical: 14, borderTopWidth: 1, borderTopColor: LINE, flexDirection: "row", justifyContent: "space-between" },
  totalLabel: { color: INK, fontSize: 15, fontWeight: "700" },
  totalPrice: { color: INK, fontSize: 16, fontWeight: "800" },
  deliveryNote: { color: MUTED, fontSize: 12 },
  orderCard: { marginBottom: 12, padding: 15, borderWidth: 1, borderColor: LINE, borderRadius: 14, backgroundColor: "#fff" },
  orderTop: { paddingBottom: 11, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: LINE },
  orderNumber: { color: INK, fontSize: 15, fontWeight: "800" },
  orderDate: { marginTop: 3, color: MUTED, fontSize: 10 },
  orderStatus: { color: GREEN, fontSize: 10, fontWeight: "800", letterSpacing: 0.5 },
  orderLine: { paddingTop: 10, flexDirection: "row", justifyContent: "space-between", gap: 10 },
  orderItem: { flex: 1, color: INK, fontSize: 12 },
  orderLineState: { color: MUTED, fontSize: 10 },
  rewardsCard: { padding: 19, borderRadius: 18, backgroundColor: MIST, borderWidth: 1, borderColor: "#dbe7df" },
  rewardStar: { width: 35, height: 35, marginBottom: 12, alignItems: "center", justifyContent: "center", backgroundColor: "#d51c2b", borderWidth: 2, borderColor: "#ffca05", borderRadius: 10 },
  rewardStarText: { color: "#fff", fontSize: 24, fontWeight: "900" },
  rewardsEyebrow: { color: GREEN, fontSize: 10, fontWeight: "800", letterSpacing: 0.8 },
  pointsValue: { marginTop: 9, color: DEEP_GREEN, fontSize: 32, fontWeight: "800" },
  pointsUnit: { fontSize: 14, fontWeight: "600" },
  rewardsTitle: { marginTop: 8, fontSize: 20, fontWeight: "700", color: INK },
  rewardsCopy: { marginTop: 7, color: MUTED, fontSize: 12, lineHeight: 17 },
  progressTrack: { height: 8, overflow: "hidden", marginTop: 17, borderRadius: 5, backgroundColor: "#d8e1db" },
  progressFill: { height: "100%", borderRadius: 5, backgroundColor: GREEN },
  nextReward: { marginTop: 8, color: DEEP_GREEN, fontSize: 11, fontWeight: "600" },
  noticeCard: { marginTop: 14, padding: 15, borderRadius: 14, borderWidth: 1, borderColor: LINE },
  noticeTitle: { color: INK, fontSize: 13, fontWeight: "700" },
  noticeCopy: { marginTop: 5, color: MUTED, fontSize: 11, lineHeight: 16 },
  storeCard: { minHeight: 80, marginTop: 10, padding: 12, flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: LINE, borderRadius: 14, backgroundColor: "#fff" },
  storeCardSelected: { borderColor: GREEN, backgroundColor: "#f5faf6" },
  storeCardClosed: { opacity: 0.6 },
  storePin: { width: 40, height: 40, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: MIST },
  storeCopy: { flex: 1, marginLeft: 11 },
  storeName: { color: INK, fontSize: 14, fontWeight: "700" },
  storeAddress: { marginTop: 2, color: MUTED, fontSize: 10 },
  storeStatus: { marginTop: 4, color: MUTED, fontSize: 10 },
  storeStatusOpen: { color: GREEN, fontWeight: "700" },
  selectedMark: { marginHorizontal: 8, color: GREEN, fontSize: 20, fontWeight: "700" },
  modalScrim: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.38)" },
  itemModal: { maxHeight: "91%", overflow: "hidden", borderTopLeftRadius: 22, borderTopRightRadius: 22, backgroundColor: "#fff" },
  modalClose: { zIndex: 2, position: "absolute", top: 14, left: 14, width: 40, height: 40, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "#fff", elevation: 2 },
  modalCloseText: { color: INK, fontSize: 28, lineHeight: 32 },
  modalImage: { width: "100%", height: 230, backgroundColor: MIST },
  modalScroll: { paddingHorizontal: 18 },
  modalCategory: { marginTop: 16, color: GREEN, fontSize: 10, letterSpacing: 0.7, fontWeight: "800" },
  modalTitle: { marginTop: 5, color: INK, fontSize: 23, lineHeight: 29, fontWeight: "800" },
  modalPrice: { marginTop: 3, color: INK, fontSize: 17, fontWeight: "700" },
  modalDescription: { marginTop: 9, color: MUTED, fontSize: 13, lineHeight: 19 },
  modalOptions: { marginTop: 15, paddingBottom: 15 },
  optionsHeading: { marginBottom: 7, color: INK, fontSize: 15, fontWeight: "700" },
  optionRow: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: LINE },
  optionName: { color: INK, fontSize: 13 },
  optionCheck: { width: 22, height: 22, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: "#8a928d", borderRadius: 6 },
  optionCheckSelected: { backgroundColor: GREEN, borderColor: GREEN },
  checkText: { color: "#fff", fontSize: 14, fontWeight: "800" },
  modalBottom: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, borderTopWidth: 1, borderTopColor: LINE },
});
