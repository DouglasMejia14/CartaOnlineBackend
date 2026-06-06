import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../config/firebase';

const COLLECTION = 'usuarios';
const SALT_ROUNDS = 10;

const getJwtSecret = (): string => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET no configurado en el servidor');
  return secret;
};

// POST /api/auth/register
export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { nombre, apellido, email, password } = req.body as {
      nombre?: string;
      apellido?: string;
      email?: string;
      password?: string;
    };

    if (!nombre || !apellido || !email || !password) {
      res.status(400).json({ error: 'nombre, apellido, email y password son obligatorios' });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
      return;
    }

    // Comprobar si el email ya existe
    const existing = await db.collection(COLLECTION).where('email', '==', email).limit(1).get();
    if (!existing.empty) {
      res.status(409).json({ error: 'El email ya está registrado' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const nuevoUsuario = {
      nombre,
      apellido,
      email,
      passwordHash,
      onboardingCompleted: false,
      creadoEn: new Date().toISOString(),
    };

    const docRef = await db.collection(COLLECTION).add(nuevoUsuario);

    const token = jwt.sign(
      { uid: docRef.id, email, nombre, apellido },
      getJwtSecret(),
      { expiresIn: '24h' }
    );

    res.status(201).json({
      token,
      usuario: { id: docRef.id, nombre, apellido, email, onboardingCompleted: false },
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

// POST /api/auth/login
export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body as { email?: string; password?: string };

    if (!email || !password) {
      res.status(400).json({ error: 'email y password son obligatorios' });
      return;
    }

    const snapshot = await db.collection(COLLECTION).where('email', '==', email).limit(1).get();

    if (snapshot.empty) {
      res.status(401).json({ error: 'Email o contraseña incorrectos' });
      return;
    }

    const doc = snapshot.docs[0];
    const userData = doc.data();

    const passwordValida = await bcrypt.compare(password, userData['passwordHash'] as string);
    if (!passwordValida) {
      res.status(401).json({ error: 'Email o contraseña incorrectos' });
      return;
    }

    const token = jwt.sign(
      { uid: doc.id, email: userData['email'], nombre: userData['nombre'], apellido: userData['apellido'] },
      getJwtSecret(),
      { expiresIn: '24h' }
    );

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
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

