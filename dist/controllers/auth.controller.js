"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.login = exports.register = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const firebase_1 = require("../config/firebase");
const COLLECTION = 'usuarios';
const SALT_ROUNDS = 10;
const getJwtSecret = () => {
    const secret = process.env.JWT_SECRET;
    if (!secret)
        throw new Error('JWT_SECRET no configurado en el servidor');
    return secret;
};
// POST /api/auth/register
const register = async (req, res) => {
    try {
        const { nombre, apellido, email, password } = req.body;
        if (!nombre || !apellido || !email || !password) {
            res.status(400).json({ error: 'nombre, apellido, email y password son obligatorios' });
            return;
        }
        if (password.length < 6) {
            res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
            return;
        }
        // Comprobar si el email ya existe
        const existing = await firebase_1.db.collection(COLLECTION).where('email', '==', email).limit(1).get();
        if (!existing.empty) {
            res.status(409).json({ error: 'El email ya está registrado' });
            return;
        }
        const passwordHash = await bcryptjs_1.default.hash(password, SALT_ROUNDS);
        const nuevoUsuario = {
            nombre,
            apellido,
            email,
            passwordHash,
            onboardingCompleted: false,
            creadoEn: new Date().toISOString(),
        };
        const docRef = await firebase_1.db.collection(COLLECTION).add(nuevoUsuario);
        const token = jsonwebtoken_1.default.sign({ uid: docRef.id, email, nombre, apellido }, getJwtSecret(), { expiresIn: '24h' });
        res.status(201).json({
            token,
            usuario: { id: docRef.id, nombre, apellido, email, onboardingCompleted: false },
        });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
};
exports.register = register;
// POST /api/auth/login
const login = async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            res.status(400).json({ error: 'email y password son obligatorios' });
            return;
        }
        const snapshot = await firebase_1.db.collection(COLLECTION).where('email', '==', email).limit(1).get();
        if (snapshot.empty) {
            res.status(401).json({ error: 'Email o contraseña incorrectos' });
            return;
        }
        const doc = snapshot.docs[0];
        const userData = doc.data();
        const passwordValida = await bcryptjs_1.default.compare(password, userData['passwordHash']);
        if (!passwordValida) {
            res.status(401).json({ error: 'Email o contraseña incorrectos' });
            return;
        }
        const token = jsonwebtoken_1.default.sign({ uid: doc.id, email: userData['email'], nombre: userData['nombre'], apellido: userData['apellido'] }, getJwtSecret(), { expiresIn: '24h' });
        res.json({
            token,
            usuario: {
                id: doc.id,
                nombre: userData['nombre'],
                apellido: userData['apellido'],
                email: userData['email'],
                onboardingCompleted: userData['onboardingCompleted'] ?? false,
            },
        });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
};
exports.login = login;
