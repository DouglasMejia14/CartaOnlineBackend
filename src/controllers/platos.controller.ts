import { Request, Response } from 'express';
import { db } from '../config/firebase';

const COLLECTION = 'platos';

interface Plato {
  nombre: string;
  descripcion: string;
  precio: number;
  categoriaId: string | null;
  subcategoriaId: string | null;
  imagen: string;
  disponible: boolean;
  creadoEn: string;
  actualizadoEn?: string;
}

export const getAll = async (_req: Request, res: Response): Promise<void> => {
  try {
    const snapshot = await db.collection(COLLECTION).get();
    const platos = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    res.json(platos);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const getById = async (req: Request, res: Response): Promise<void> => {
  try {
    const doc = await db.collection(COLLECTION).doc(req.params.id).get();
    if (!doc.exists) {
      res.status(404).json({ error: 'Plato no encontrado' });
      return;
    }
    res.json({ id: doc.id, ...doc.data() });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const create = async (req: Request, res: Response): Promise<void> => {
  try {
    const { nombre, descripcion, precio, categoriaId, subcategoriaId, imagen, disponible } = req.body as Partial<Plato>;

    if (!nombre || precio === undefined) {
      res.status(400).json({ error: 'nombre y precio son obligatorios' });
      return;
    }

    const nuevoPlato: Plato = {
      nombre,
      descripcion: descripcion ?? '',
      precio: Number(precio),
      categoriaId: categoriaId ?? null,
      subcategoriaId: subcategoriaId ?? null,
      imagen: imagen ?? '',
      disponible: disponible !== undefined ? Boolean(disponible) : true,
      creadoEn: new Date().toISOString(),
    };

    const docRef = await db.collection(COLLECTION).add(nuevoPlato);
    res.status(201).json({ id: docRef.id, ...nuevoPlato });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const update = async (req: Request, res: Response): Promise<void> => {
  try {
    const ref = db.collection(COLLECTION).doc(req.params.id);
    const doc = await ref.get();

    if (!doc.exists) {
      res.status(404).json({ error: 'Plato no encontrado' });
      return;
    }

    const campos = req.body as Record<string, unknown>;
    if (campos['precio'] !== undefined) campos['precio'] = Number(campos['precio']);
    if (campos['disponible'] !== undefined) campos['disponible'] = Boolean(campos['disponible']);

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
      res.status(404).json({ error: 'Plato no encontrado' });
      return;
    }

    await ref.delete();
    res.json({ message: 'Plato eliminado correctamente' });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
