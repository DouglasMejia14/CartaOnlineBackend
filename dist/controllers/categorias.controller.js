"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.remove = exports.update = exports.create = exports.getById = exports.getAll = void 0;
const firebase_1 = require("../config/firebase");
const COLLECTION = 'categorias';
const getAll = async (_req, res) => {
    try {
        const snapshot = await firebase_1.db.collection(COLLECTION).orderBy('orden').get();
        const categorias = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        res.json(categorias);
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
            res.status(404).json({ error: 'Categoría no encontrada' });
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
        const { nombre, descripcion, orden, subcategorias } = req.body;
        if (!nombre) {
            res.status(400).json({ error: 'nombre es obligatorio' });
            return;
        }
        const nuevaCategoria = {
            nombre,
            descripcion: descripcion ?? '',
            orden: orden !== undefined ? Number(orden) : 0,
            subcategorias: Array.isArray(subcategorias) ? subcategorias : [],
            creadoEn: new Date().toISOString(),
        };
        const docRef = await firebase_1.db.collection(COLLECTION).add(nuevaCategoria);
        res.status(201).json({ id: docRef.id, ...nuevaCategoria });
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
            res.status(404).json({ error: 'Categoría no encontrada' });
            return;
        }
        const campos = req.body;
        if (campos['orden'] !== undefined)
            campos['orden'] = Number(campos['orden']);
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
            res.status(404).json({ error: 'Categoría no encontrada' });
            return;
        }
        await ref.delete();
        res.json({ message: 'Categoría eliminada correctamente' });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
};
exports.remove = remove;
