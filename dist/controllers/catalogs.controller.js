"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listCatalogs = listCatalogs;
exports.createCatalog = createCatalog;
exports.getCatalogById = getCatalogById;
exports.getCatalogBySlug = getCatalogBySlug;
exports.incrementCatalogVisitBySlug = incrementCatalogVisitBySlug;
exports.updateCatalog = updateCatalog;
exports.deleteCatalog = deleteCatalog;
exports.addItem = addItem;
exports.updateItem = updateItem;
exports.removeItem = removeItem;
const uuid_1 = require("uuid");
const crypto_1 = require("crypto");
const firestore_1 = require("firebase-admin/firestore");
const firebase_1 = require("../config/firebase");
const COLLECTION = 'catalogs';
const VISITS_THROTTLE_COLLECTION = 'catalog_visit_throttle';
const VISIT_THROTTLE_SECONDS = 60;
function normalizeItem(raw) {
    const updatedAt = (raw.updatedAt ?? raw.actualizadoEn);
    return {
        id: raw.id ?? '',
        name: (raw.name ?? raw.nombre) ?? '',
        description: (raw.description ?? raw.descripcion) ?? '',
        price: Number(raw.price ?? raw.precio ?? 0),
        categoryId: (raw.categoryId ?? raw.categoriaId ?? raw.category ?? null),
        subcategoryId: (raw.subcategoryId ?? null),
        images: Array.isArray(raw.images)
            ? raw.images
            : raw.imagen
                ? [raw.imagen]
                : [],
        available: Boolean(raw.available ?? raw.disponible ?? true),
        sizes: Array.isArray(raw.sizes)
            ? raw.sizes
            : Array.isArray(raw.tallas)
                ? raw.tallas
                : [],
        brand: (raw.brand ?? raw.marca ?? ''),
        createdAt: (raw.createdAt ?? raw.creadoEn) ?? new Date().toISOString(),
        ...(updatedAt !== undefined ? { updatedAt } : {}),
    };
}
const VISITS_ALIASES = ['visitCount', 'visit_count', 'views'];
function toVisitNumber(value) {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.trunc(parsed) : 0;
}
function resolveVisitsFromPayload(payload) {
    if (Object.prototype.hasOwnProperty.call(payload, 'visits')) {
        return toVisitNumber(payload.visits);
    }
    for (const alias of VISITS_ALIASES) {
        if (Object.prototype.hasOwnProperty.call(payload, alias)) {
            return toVisitNumber(payload[alias]);
        }
    }
    return 0;
}
const GOOGLE_MAPS_ALIASES = ['google_maps', 'ubicacion', 'locationUrl', 'mapsUrl'];
function isValidGoogleMapsUrl(value) {
    try {
        const parsed = new URL(value);
        const host = parsed.hostname.toLowerCase();
        return (host === 'maps.google.com' ||
            host.endsWith('.google.com') ||
            host === 'maps.app.goo.gl' ||
            host === 'goo.gl');
    }
    catch {
        return false;
    }
}
function hasOwn(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
}
function resolveGoogleMapsFromPayload(payload) {
    if (hasOwn(payload, 'googleMaps')) {
        return { found: true, value: payload.googleMaps ?? null };
    }
    for (const alias of GOOGLE_MAPS_ALIASES) {
        if (hasOwn(payload, alias)) {
            return { found: true, value: payload[alias] ?? null };
        }
    }
    return { found: false, value: null };
}
function normalizeCatalogResponse(raw) {
    const normalized = { ...raw };
    const resolved = resolveGoogleMapsFromPayload(normalized);
    normalized.visits = resolveVisitsFromPayload(normalized);
    if (resolved.found) {
        normalized.googleMaps = resolved.value;
    }
    for (const alias of GOOGLE_MAPS_ALIASES) {
        delete normalized[alias];
    }
    for (const alias of VISITS_ALIASES) {
        delete normalized[alias];
    }
    return normalized;
}
// ─── Helpers ───────────────────────────────────────────────────────────────
function generateSlug(title, id) {
    const base = title
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '') // strip diacritics
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '') // remove non-alphanumeric
        .trim()
        .replace(/\s+/g, '-'); // spaces → hyphens
    return `${base}-${id.slice(0, 6)}`;
}
function defaultTheme() {
    return {
        bgType: 'gradient',
        bgValue: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        primaryColor: '#764ba2',
        secondaryColor: '#667eea',
        fontFamily: 'Inter, sans-serif',
        borderRadius: 'md',
    };
}
function defaultCategories(type) {
    const names = type === 'products'
        ? ['General', 'Destacados', 'Novedades', 'Ofertas']
        : ['Entradas', 'Platos principales', 'Postres', 'Bebidas'];
    return names.map(name => ({ id: (0, uuid_1.v4)(), name, subcategories: [] }));
}
function getClientIp(req) {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.trim()) {
        return forwarded.split(',')[0].trim();
    }
    if (Array.isArray(forwarded) && forwarded.length > 0 && forwarded[0]) {
        return forwarded[0].split(',')[0].trim();
    }
    return req.ip || 'unknown';
}
function getUserAgent(req) {
    const userAgent = req.headers['user-agent'];
    return typeof userAgent === 'string' && userAgent.trim() ? userAgent.trim() : 'unknown';
}
function visitorHashForSlug(slug, req) {
    const ip = getClientIp(req);
    const userAgent = getUserAgent(req);
    return (0, crypto_1.createHash)('sha256').update(`${slug}|${ip}|${userAgent}`).digest('hex');
}
// ─── Controllers ───────────────────────────────────────────────────────────
async function listCatalogs(req, res) {
    try {
        const { uid } = req.user;
        const snapshot = await firebase_1.db.collection(COLLECTION).where('userId', '==', uid).get();
        const catalogs = snapshot.docs.map(doc => normalizeCatalogResponse(doc.data()));
        res.json(catalogs);
    }
    catch (err) {
        console.error('listCatalogs error:', err);
        res.status(500).json({ error: 'Error al obtener catálogos' });
    }
}
async function createCatalog(req, res) {
    try {
        const { type, title } = req.body;
        if (!type || !title) {
            res.status(400).json({ error: 'type and title are required' });
            return;
        }
        if (type !== 'restaurant' && type !== 'products') {
            res.status(400).json({ error: 'type must be "restaurant" or "products"' });
            return;
        }
        const id = (0, uuid_1.v4)();
        const now = new Date().toISOString();
        const { uid } = req.user;
        const catalog = {
            id,
            userId: uid,
            slug: generateSlug(title, id),
            type,
            title,
            description: '',
            googleMaps: null,
            logo: null,
            theme: defaultTheme(),
            items: [],
            categories: defaultCategories(type),
            visits: 0,
            createdAt: now,
            updatedAt: now,
        };
        await firebase_1.db.collection(COLLECTION).doc(id).set(catalog);
        res.status(201).json(catalog);
    }
    catch (err) {
        console.error('createCatalog error:', err);
        res.status(500).json({ error: 'Error al crear catálogo' });
    }
}
async function getCatalogById(req, res) {
    try {
        const { id } = req.params;
        const doc = await firebase_1.db.collection(COLLECTION).doc(id).get();
        if (!doc.exists) {
            res.status(404).json({ error: 'Catalog not found' });
            return;
        }
        const data = doc.data();
        if (Array.isArray(data.items)) {
            data.items = data.items.map(normalizeItem);
        }
        res.json(normalizeCatalogResponse(data));
    }
    catch (err) {
        console.error('getCatalogById error:', err);
        res.status(500).json({ error: 'Error al obtener catálogo' });
    }
}
async function getCatalogBySlug(req, res) {
    try {
        const { slug } = req.params;
        const snapshot = await firebase_1.db.collection(COLLECTION).where('slug', '==', slug).limit(1).get();
        if (snapshot.empty) {
            res.status(404).json({ error: 'Catalog not found' });
            return;
        }
        const data = snapshot.docs[0].data();
        if (Array.isArray(data.items)) {
            data.items = data.items.map(normalizeItem);
        }
        res.json(normalizeCatalogResponse(data));
    }
    catch (err) {
        console.error('getCatalogBySlug error:', err);
        res.status(500).json({ error: 'Error al obtener catálogo' });
    }
}
async function incrementCatalogVisitBySlug(req, res) {
    try {
        const { slug } = req.params;
        const snapshot = await firebase_1.db.collection(COLLECTION).where('slug', '==', slug).limit(1).get();
        if (snapshot.empty) {
            res.status(404).json({ error: 'Catalog not found' });
            return;
        }
        const catalogDoc = snapshot.docs[0];
        const visitorHash = visitorHashForSlug(slug, req);
        const throttleRef = firebase_1.db.collection(VISITS_THROTTLE_COLLECTION).doc(`${slug}_${visitorHash}`);
        const nowMs = Date.now();
        const throttleWindowMs = VISIT_THROTTLE_SECONDS * 1000;
        const nextVisits = await firebase_1.db.runTransaction(async (transaction) => {
            const current = await transaction.get(catalogDoc.ref);
            const currentData = current.data();
            const currentVisits = resolveVisitsFromPayload(currentData);
            const throttleDoc = await transaction.get(throttleRef);
            const throttleData = (throttleDoc.data() ?? {});
            const lastVisitAt = typeof throttleData.lastVisitAt === 'string'
                ? Date.parse(throttleData.lastVisitAt)
                : Number.NaN;
            if (Number.isFinite(lastVisitAt)) {
                const elapsed = nowMs - lastVisitAt;
                if (elapsed < throttleWindowMs) {
                    const retryAfterSeconds = Math.max(1, Math.ceil((throttleWindowMs - elapsed) / 1000));
                    return {
                        incremented: false,
                        visits: currentVisits,
                        retryAfterSeconds,
                    };
                }
            }
            const visits = currentVisits + 1;
            const nowIso = new Date(nowMs).toISOString();
            transaction.update(catalogDoc.ref, {
                visits,
                updatedAt: nowIso,
                visitCount: firestore_1.FieldValue.delete(),
                visit_count: firestore_1.FieldValue.delete(),
                views: firestore_1.FieldValue.delete(),
            });
            transaction.set(throttleRef, {
                slug,
                visitorHash,
                lastVisitAt: nowIso,
            });
            return {
                incremented: true,
                visits,
                retryAfterSeconds: 0,
            };
        });
        if (!nextVisits.incremented) {
            res.json({
                ok: true,
                visits: nextVisits.visits,
                throttled: true,
                retryAfterSeconds: nextVisits.retryAfterSeconds,
            });
            return;
        }
        res.json({ ok: true, visits: nextVisits.visits });
    }
    catch (err) {
        console.error('incrementCatalogVisitBySlug error:', err);
        res.status(500).json({ error: 'Error al registrar visita' });
    }
}
async function updateCatalog(req, res) {
    try {
        const { id } = req.params;
        const docRef = firebase_1.db.collection(COLLECTION).doc(id);
        const doc = await docRef.get();
        if (!doc.exists) {
            res.status(404).json({ error: 'Catalog not found' });
            return;
        }
        // Only allow updating safe fields — never id, slug, type, createdAt
        const body = req.body;
        const { title, description, theme, items, categories, logo, instagram, facebook, tiktok, updatedAt } = body;
        const updates = {};
        const googleMapsResolved = resolveGoogleMapsFromPayload(body);
        if (title !== undefined)
            updates.title = title;
        if (description !== undefined)
            updates.description = description;
        if (theme !== undefined)
            updates.theme = theme;
        if (items !== undefined)
            updates.items = items;
        if (categories !== undefined)
            updates.categories = categories;
        if (logo !== undefined)
            updates.logo = logo;
        if (instagram !== undefined)
            updates.instagram = instagram;
        if (facebook !== undefined)
            updates.facebook = facebook;
        if (tiktok !== undefined)
            updates.tiktok = tiktok;
        if (googleMapsResolved.found) {
            const mapsValue = googleMapsResolved.value;
            if (mapsValue !== null && typeof mapsValue !== 'string') {
                res.status(400).json({ error: 'googleMaps must be a string, null, or a Google Maps URL alias' });
                return;
            }
            if (typeof mapsValue === 'string' && !isValidGoogleMapsUrl(mapsValue)) {
                res.status(400).json({ error: 'googleMaps must be a valid Google Maps URL' });
                return;
            }
            updates.googleMaps = mapsValue;
            for (const alias of GOOGLE_MAPS_ALIASES) {
                updates[alias] = firestore_1.FieldValue.delete();
            }
        }
        updates.updatedAt = updatedAt ?? new Date().toISOString();
        await docRef.update(updates);
        const updated = await docRef.get();
        res.json(normalizeCatalogResponse(updated.data()));
    }
    catch (err) {
        console.error('updateCatalog error:', err);
        res.status(500).json({ error: 'Error al actualizar catálogo' });
    }
}
async function deleteCatalog(req, res) {
    try {
        const { id } = req.params;
        const doc = await firebase_1.db.collection(COLLECTION).doc(id).get();
        if (!doc.exists) {
            res.status(404).json({ error: 'Catalog not found' });
            return;
        }
        await firebase_1.db.collection(COLLECTION).doc(id).delete();
        res.status(204).send();
    }
    catch (err) {
        console.error('deleteCatalog error:', err);
        res.status(500).json({ error: 'Error al eliminar catálogo' });
    }
}
// ─── Items ─────────────────────────────────────────────────────────────────
async function addItem(req, res) {
    try {
        const { id } = req.params;
        const docRef = firebase_1.db.collection(COLLECTION).doc(id);
        const doc = await docRef.get();
        if (!doc.exists) {
            res.status(404).json({ error: 'Catalog not found' });
            return;
        }
        const { name, description, price, categoryId, subcategoryId, images, available, sizes, brand } = req.body;
        if (!name || price === undefined) {
            res.status(400).json({ error: 'name and price are required' });
            return;
        }
        if (sizes !== undefined && !Array.isArray(sizes)) {
            res.status(400).json({ error: 'sizes must be an array of strings' });
            return;
        }
        if (images !== undefined && !Array.isArray(images)) {
            res.status(400).json({ error: 'images must be an array of strings' });
            return;
        }
        const nuevoItem = {
            id: (0, uuid_1.v4)(),
            name,
            description: description ?? '',
            price: Number(price),
            categoryId: categoryId ?? null,
            subcategoryId: subcategoryId ?? null,
            images: images ?? [],
            available: available !== undefined ? Boolean(available) : true,
            sizes: sizes ?? [],
            brand: brand ?? '',
            createdAt: new Date().toISOString(),
        };
        const data = doc.data();
        const items = Array.isArray(data.items)
            ? data.items.map(normalizeItem)
            : [];
        items.push(nuevoItem);
        await docRef.update({ items, updatedAt: new Date().toISOString() });
        res.status(201).json(nuevoItem);
    }
    catch (err) {
        console.error('addItem error:', err);
        res.status(500).json({ error: 'Error al agregar item' });
    }
}
async function updateItem(req, res) {
    try {
        const { id, itemId } = req.params;
        const docRef = firebase_1.db.collection(COLLECTION).doc(id);
        const doc = await docRef.get();
        if (!doc.exists) {
            res.status(404).json({ error: 'Catalog not found' });
            return;
        }
        const data = doc.data();
        const items = Array.isArray(data.items)
            ? data.items.map(normalizeItem)
            : [];
        const index = items.findIndex((item) => item.id === itemId);
        if (index === -1) {
            res.status(404).json({ error: 'Item not found' });
            return;
        }
        const campos = req.body;
        if (campos.sizes !== undefined && !Array.isArray(campos.sizes)) {
            res.status(400).json({ error: 'sizes must be an array of strings' });
            return;
        }
        if (campos.images !== undefined && !Array.isArray(campos.images)) {
            res.status(400).json({ error: 'images must be an array of strings' });
            return;
        }
        items[index] = {
            ...items[index],
            ...campos,
            id: itemId,
            price: campos.price !== undefined ? Number(campos.price) : items[index].price,
            available: campos.available !== undefined ? Boolean(campos.available) : items[index].available,
            sizes: campos.sizes !== undefined ? campos.sizes : items[index].sizes,
            images: campos.images !== undefined ? campos.images : items[index].images,
            brand: campos.brand !== undefined ? campos.brand : items[index].brand,
            subcategoryId: campos.subcategoryId !== undefined ? campos.subcategoryId : items[index].subcategoryId,
            updatedAt: new Date().toISOString(),
        };
        await docRef.update({ items, updatedAt: new Date().toISOString() });
        res.json(items[index]);
    }
    catch (err) {
        console.error('updateItem error:', err);
        res.status(500).json({ error: 'Error al actualizar item' });
    }
}
async function removeItem(req, res) {
    try {
        const { id, itemId } = req.params;
        const docRef = firebase_1.db.collection(COLLECTION).doc(id);
        const doc = await docRef.get();
        if (!doc.exists) {
            res.status(404).json({ error: 'Catalog not found' });
            return;
        }
        const data = doc.data();
        const items = Array.isArray(data.items)
            ? data.items.map(normalizeItem)
            : [];
        const index = items.findIndex((item) => item.id === itemId);
        if (index === -1) {
            res.status(404).json({ error: 'Item not found' });
            return;
        }
        items.splice(index, 1);
        await docRef.update({ items, updatedAt: new Date().toISOString() });
        res.status(204).send();
    }
    catch (err) {
        console.error('removeItem error:', err);
        res.status(500).json({ error: 'Error al eliminar item' });
    }
}
