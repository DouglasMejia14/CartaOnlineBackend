import { Request, Response } from 'express';
import { db } from '../config/firebase';

const COLLECTION = 'categorias';

interface Subcategoria {
  id: string;
  nombre: string;
}

interface Categoria {
  nombre: string;
  descripcion: string;
  orden: number;
  subcategorias: Subcategoria[];
  creadoEn: string;
  actualizadoEn?: string;
}

export const getAll = async (_req: Request, res: Response): Promise<void> => {
  try {
    const snapshot = await db.collection(COLLECTION).orderBy('orden').get();
    const categorias = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    res.json(categorias);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const getById = async (req: Request, res: Response): Promise<void> => {
  try {
    const doc = await db.collection(COLLECTION).doc(req.params.id).get();
    if (!doc.exists) {
      res.status(404).json({ error: 'Categoría no encontrada' });
      return;
    }
    res.json({ id: doc.id, ...doc.data() });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const create = async (req: Request, res: Response): Promise<void> => {
  try {
    const { nombre, descripcion, orden, subcategorias } = req.body as Partial<Categoria>;

    if (!nombre) {
      res.status(400).json({ error: 'nombre es obligatorio' });
      return;
    }

    const nuevaCategoria: Categoria = {
      nombre,
      descripcion: descripcion ?? '',
      orden: orden !== undefined ? Number(orden) : 0,
      subcategorias: Array.isArray(subcategorias) ? subcategorias : [],
      creadoEn: new Date().toISOString(),
    };

    const docRef = await db.collection(COLLECTION).add(nuevaCategoria);
    res.status(201).json({ id: docRef.id, ...nuevaCategoria });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const update = async (req: Request, res: Response): Promise<void> => {
  try {
    const ref = db.collection(COLLECTION).doc(req.params.id);
    const doc = await ref.get();

    if (!doc.exists) {
      res.status(404).json({ error: 'Categoría no encontrada' });
      return;
    }

    const campos = req.body as Record<string, unknown>;
    if (campos['orden'] !== undefined) campos['orden'] = Number(campos['orden']);

    await ref.update({ ...campos, actualizadoEn: new Date().toISOString() });
    const updated = await ref.get();
    res.json({ id: updated.id, ...updated.data() });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const remove = async (req: Request, res: Response): Promise<void> => {
  try {
    const ref = db.collection(COLLECTION).doc(req.params.id);
    const doc = await ref.get();

    if (!doc.exists) {
      res.status(404).json({ error: 'Categoría no encontrada' });
      return;
    }

    await ref.delete();
    res.json({ message: 'Categoría eliminada correctamente' });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
