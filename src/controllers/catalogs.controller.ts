import { Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { createHash } from 'crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '../config/firebase';
import { JwtPayload } from '../middleware/auth';

type AuthRequest = Request & { user: JwtPayload };

const COLLECTION = 'catalogs';
const VISITS_THROTTLE_COLLECTION = 'catalog_visit_throttle';
const VISIT_THROTTLE_SECONDS = 60;

interface Subcategory {
  id: string;
  name: string;
}

export interface Category {
  id: string;
  name: string;
  subcategories: Subcategory[];
}

interface Item {
  id: string;
  name: string;
  description: string;
  price: number;
  categoryId: string | null;
  subcategoryId: string | null;
  images: string[];
  available: boolean;
  sizes: string[];
  brand: string;
  createdAt: string;
  updatedAt?: string;
}

function normalizeItem(raw: Record<string, unknown>): Item {
  const updatedAt = (raw.updatedAt ?? raw.actualizadoEn) as string | undefined;
  return {
    id: (raw.id as string) ?? '',
    name: (raw.name ?? raw.nombre) as string ?? '',
    description: (raw.description ?? raw.descripcion) as string ?? '',
    price: Number(raw.price ?? raw.precio ?? 0),
    categoryId: (raw.categoryId ?? raw.categoriaId ?? raw.category ?? null) as string | null,
    subcategoryId: (raw.subcategoryId ?? null) as string | null,
    images: Array.isArray(raw.images)
      ? (raw.images as string[])
      : raw.imagen
        ? [raw.imagen as string]
        : [],
    available: Boolean(raw.available ?? raw.disponible ?? true),
    sizes: Array.isArray(raw.sizes)
      ? (raw.sizes as string[])
      : Array.isArray(raw.tallas)
        ? (raw.tallas as string[])
        : [],
    brand: (raw.brand ?? raw.marca ?? '') as string,
    createdAt: (raw.createdAt ?? raw.creadoEn) as string ?? new Date().toISOString(),
    ...(updatedAt !== undefined ? { updatedAt } : {}),
  };
}

const VISITS_ALIASES = ['visitCount', 'visit_count', 'views'] as const;

function toVisitNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.trunc(parsed) : 0;
}

function resolveVisitsFromPayload(payload: Record<string, unknown>): number {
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

  const GOOGLE_MAPS_ALIASES = ['google_maps', 'ubicacion', 'locationUrl', 'mapsUrl'] as const;

  function isValidGoogleMapsUrl(value: string): boolean {
    try {
      const parsed = new URL(value);
      const host = parsed.hostname.toLowerCase();
      return (
        host === 'maps.google.com' ||
        host.endsWith('.google.com') ||
        host === 'maps.app.goo.gl' ||
        host === 'goo.gl'
      );
    } catch {
      return false;
    }
  }

  function hasOwn(obj: Record<string, unknown>, key: string): boolean {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  function resolveGoogleMapsFromPayload(payload: Record<string, unknown>): { found: boolean; value: string | null } {
    if (hasOwn(payload, 'googleMaps')) {
      return { found: true, value: (payload.googleMaps as string | null) ?? null };
    }

    for (const alias of GOOGLE_MAPS_ALIASES) {
      if (hasOwn(payload, alias)) {
        return { found: true, value: (payload[alias] as string | null) ?? null };
      }
    }

    return { found: false, value: null };
  }

  function normalizeCatalogResponse(raw: Record<string, unknown>): Record<string, unknown> {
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

function generateSlug(title: string, id: string): string {
  const base = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')  // strip diacritics
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')     // remove non-alphanumeric
    .trim()
    .replace(/\s+/g, '-');            // spaces → hyphens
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

function defaultCategories(type: string): Category[] {
  const names = type === 'products'
    ? ['General', 'Destacados', 'Novedades', 'Ofertas']
    : ['Entradas', 'Platos principales', 'Postres', 'Bebidas'];
  return names.map(name => ({ id: uuidv4(), name, subcategories: [] }));
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }

  if (Array.isArray(forwarded) && forwarded.length > 0 && forwarded[0]) {
    return forwarded[0].split(',')[0].trim();
  }

  return req.ip || 'unknown';
}

function getUserAgent(req: Request): string {
  const userAgent = req.headers['user-agent'];
  return typeof userAgent === 'string' && userAgent.trim() ? userAgent.trim() : 'unknown';
}

function visitorHashForSlug(slug: string, req: Request): string {
  const ip = getClientIp(req);
  const userAgent = getUserAgent(req);
  return createHash('sha256').update(`${slug}|${ip}|${userAgent}`).digest('hex');
}

// ─── Controllers ───────────────────────────────────────────────────────────

export async function listCatalogs(req: Request, res: Response): Promise<void> {
  try {
    const { uid } = (req as AuthRequest).user;
    const snapshot = await db.collection(COLLECTION).where('userId', '==', uid).get();
    const catalogs = snapshot.docs.map(doc => normalizeCatalogResponse(doc.data() as Record<string, unknown>));
    res.json(catalogs);
  } catch (err) {
    console.error('listCatalogs error:', err);
    res.status(500).json({ error: 'Error al obtener catálogos' });
  }
}

export async function createCatalog(req: Request, res: Response): Promise<void> {
  try {
    const { type, title } = req.body as { type?: string; title?: string };

    if (!type || !title) {
      res.status(400).json({ error: 'type and title are required' });
      return;
    }
    if (type !== 'restaurant' && type !== 'products') {
      res.status(400).json({ error: 'type must be "restaurant" or "products"' });
      return;
    }

    const id = uuidv4();
    const now = new Date().toISOString();

    const { uid } = (req as AuthRequest).user;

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

    await db.collection(COLLECTION).doc(id).set(catalog);
    res.status(201).json(catalog);
  } catch (err) {
    console.error('createCatalog error:', err);
    res.status(500).json({ error: 'Error al crear catálogo' });
  }
}

export async function getCatalogById(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const doc = await db.collection(COLLECTION).doc(id).get();

    if (!doc.exists) {
      res.status(404).json({ error: 'Catalog not found' });
      return;
    }
    const data = doc.data() as Record<string, unknown>;
    if (Array.isArray(data.items)) {
      data.items = (data.items as Record<string, unknown>[]).map(normalizeItem);
    }
    res.json(normalizeCatalogResponse(data));
  } catch (err) {
    console.error('getCatalogById error:', err);
    res.status(500).json({ error: 'Error al obtener catálogo' });
  }
}

export async function getCatalogBySlug(req: Request, res: Response): Promise<void> {
  try {
    const { slug } = req.params;
    const snapshot = await db.collection(COLLECTION).where('slug', '==', slug).limit(1).get();

    if (snapshot.empty) {
      res.status(404).json({ error: 'Catalog not found' });
      return;
    }
    const data = snapshot.docs[0].data() as Record<string, unknown>;
    if (Array.isArray(data.items)) {
      data.items = (data.items as Record<string, unknown>[]).map(normalizeItem);
    }
    res.json(normalizeCatalogResponse(data));
  } catch (err) {
    console.error('getCatalogBySlug error:', err);
    res.status(500).json({ error: 'Error al obtener catálogo' });
  }
}

export async function incrementCatalogVisitBySlug(req: Request, res: Response): Promise<void> {
  try {
    const { slug } = req.params;
    const snapshot = await db.collection(COLLECTION).where('slug', '==', slug).limit(1).get();

    if (snapshot.empty) {
      res.status(404).json({ error: 'Catalog not found' });
      return;
    }

    const catalogDoc = snapshot.docs[0];
    const visitorHash = visitorHashForSlug(slug, req);
    const throttleRef = db.collection(VISITS_THROTTLE_COLLECTION).doc(`${slug}_${visitorHash}`);
    const nowMs = Date.now();
    const throttleWindowMs = VISIT_THROTTLE_SECONDS * 1000;

    const nextVisits = await db.runTransaction(async (transaction) => {
      const current = await transaction.get(catalogDoc.ref);
      const currentData = current.data() as Record<string, unknown>;
      const currentVisits = resolveVisitsFromPayload(currentData);
      const throttleDoc = await transaction.get(throttleRef);
      const throttleData = (throttleDoc.data() ?? {}) as Record<string, unknown>;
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
        visitCount: FieldValue.delete(),
        visit_count: FieldValue.delete(),
        views: FieldValue.delete(),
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
  } catch (err) {
    console.error('incrementCatalogVisitBySlug error:', err);
    res.status(500).json({ error: 'Error al registrar visita' });
  }
}

export async function updateCatalog(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const docRef = db.collection(COLLECTION).doc(id);
    const doc = await docRef.get();

    if (!doc.exists) {
      res.status(404).json({ error: 'Catalog not found' });
      return;
    }

    // Only allow updating safe fields — never id, slug, type, createdAt
    const body = req.body as Record<string, unknown>;
    const { title, description, theme, items, categories, logo, instagram, facebook, tiktok, updatedAt } = body;
    const updates: Record<string, unknown> = {};
    const googleMapsResolved = resolveGoogleMapsFromPayload(body);

    if (title !== undefined) updates.title = title;
    if (description !== undefined) updates.description = description;
    if (theme !== undefined) updates.theme = theme;
    if (items !== undefined) updates.items = items;
    if (categories !== undefined) updates.categories = categories;
    if (logo !== undefined) updates.logo = logo;
    if (instagram !== undefined) updates.instagram = instagram;
    if (facebook !== undefined) updates.facebook = facebook;
    if (tiktok !== undefined) updates.tiktok = tiktok;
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
        updates[alias] = FieldValue.delete();
      }
    }
    updates.updatedAt = updatedAt ?? new Date().toISOString();

    await docRef.update(updates);
    const updated = await docRef.get();
    res.json(normalizeCatalogResponse(updated.data() as Record<string, unknown>));
  } catch (err) {
    console.error('updateCatalog error:', err);
    res.status(500).json({ error: 'Error al actualizar catálogo' });
  }
}

export async function deleteCatalog(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const doc = await db.collection(COLLECTION).doc(id).get();

    if (!doc.exists) {
      res.status(404).json({ error: 'Catalog not found' });
      return;
    }

    await db.collection(COLLECTION).doc(id).delete();
    res.status(204).send();
  } catch (err) {
    console.error('deleteCatalog error:', err);
    res.status(500).json({ error: 'Error al eliminar catálogo' });
  }
}

// ─── Items ─────────────────────────────────────────────────────────────────

export async function addItem(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const docRef = db.collection(COLLECTION).doc(id);
    const doc = await docRef.get();

    if (!doc.exists) {
      res.status(404).json({ error: 'Catalog not found' });
      return;
    }

    const { name, description, price, categoryId, subcategoryId, images, available, sizes, brand } =
      req.body as Partial<Item>;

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

    const nuevoItem: Item = {
      id: uuidv4(),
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

    const data = doc.data() as Record<string, unknown>;
    const items: Item[] = Array.isArray(data.items)
      ? (data.items as Record<string, unknown>[]).map(normalizeItem)
      : [];
    items.push(nuevoItem);

    await docRef.update({ items, updatedAt: new Date().toISOString() });
    res.status(201).json(nuevoItem);
  } catch (err) {
    console.error('addItem error:', err);
    res.status(500).json({ error: 'Error al agregar item' });
  }
}

export async function updateItem(req: Request, res: Response): Promise<void> {
  try {
    const { id, itemId } = req.params;
    const docRef = db.collection(COLLECTION).doc(id);
    const doc = await docRef.get();

    if (!doc.exists) {
      res.status(404).json({ error: 'Catalog not found' });
      return;
    }

    const data = doc.data() as Record<string, unknown>;
    const items: Item[] = Array.isArray(data.items)
      ? (data.items as Record<string, unknown>[]).map(normalizeItem)
      : [];
    const index = items.findIndex((item) => item.id === itemId);

    if (index === -1) {
      res.status(404).json({ error: 'Item not found' });
      return;
    }

    const campos = req.body as Partial<Item>;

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
  } catch (err) {
    console.error('updateItem error:', err);
    res.status(500).json({ error: 'Error al actualizar item' });
  }
}

export async function removeItem(req: Request, res: Response): Promise<void> {
  try {
    const { id, itemId } = req.params;
    const docRef = db.collection(COLLECTION).doc(id);
    const doc = await docRef.get();

    if (!doc.exists) {
      res.status(404).json({ error: 'Catalog not found' });
      return;
    }

    const data = doc.data() as Record<string, unknown>;
    const items: Item[] = Array.isArray(data.items)
      ? (data.items as Record<string, unknown>[]).map(normalizeItem)
      : [];
    const index = items.findIndex((item) => item.id === itemId);

    if (index === -1) {
      res.status(404).json({ error: 'Item not found' });
      return;
    }

    items.splice(index, 1);

    await docRef.update({ items, updatedAt: new Date().toISOString() });
    res.status(204).send();
  } catch (err) {
    console.error('removeItem error:', err);
    res.status(500).json({ error: 'Error al eliminar item' });
  }
}
