"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.remove = exports.update = exports.create = exports.getById = exports.getAll = void 0;
const firebase_1 = require("../config/firebase");
const COLLECTION = 'platos';
const getAll = async (_req, res) => {
    try {
        const snapshot = await firebase_1.db.collection(COLLECTION).get();
        const platos = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        res.json(platos);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
};
exports.getAll = getAll;
const getById = async (req, res) => {
    try {
        const doc = await firebase_1.db.collection(COLLECTION).doc(req.params.id).get();
        if (!doc.exists) {
            res.status(404).json({ error: 'Plato no encontrado' });
            return;
        }
        res.json({ id: doc.id, ...doc.data() });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
};
exports.getById = getById;
const create = async (req, res) => {
    try {
        const { nombre, descripcion, precio, categoriaId, subcategoriaId, imagen, disponible } = req.body;
        if (!nombre || precio === undefined) {
            res.status(400).json({ error: 'nombre y precio son obligatorios' });
            return;
        }
        const nuevoPlato = {
            nombre,
            descripcion: descripcion ?? '',
            precio: Number(precio),
            categoriaId: categoriaId ?? null,
            subcategoriaId: subcategoriaId ?? null,
            imagen: imagen ?? '',
            disponible: disponible !== undefined ? Boolean(disponible) : true,
            creadoEn: new Date().toISOString(),
        };
        const docRef = await firebase_1.db.collection(COLLECTION).add(nuevoPlato);
        res.status(201).json({ id: docRef.id, ...nuevoPlato });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
};
exports.create = create;
const update = async (req, res) => {
    try {
        const ref = firebase_1.db.collection(COLLECTION).doc(req.params.id);
        const doc = await ref.get();
        if (!doc.exists) {
            res.status(404).json({ error: 'Plato no encontrado' });
            return;
        }
        const campos = req.body;
        if (campos['precio'] !== undefined)
            campos['precio'] = Number(campos['precio']);
        if (campos['disponible'] !== undefined)
            campos['disponible'] = Boolean(campos['disponible']);
        await ref.update({ ...campos, actualizadoEn: new Date().toISOString() });
        const updated = await ref.get();
        res.json({ id: updated.id, ...updated.data() });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
};
exports.update = update;
const remove = async (req, res) => {
    try {
        const ref = firebase_1.db.collection(COLLECTION).doc(req.params.id);
        const doc = await ref.get();
        if (!doc.exists) {
            res.status(404).json({ error: 'Plato no encontrado' });
            return;
        }
        await ref.delete();
        res.json({ message: 'Plato eliminado correctamente' });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
};
exports.remove = remove;
