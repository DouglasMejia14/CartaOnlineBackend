"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.completeOnboarding = void 0;
const firebase_1 = require("../config/firebase");
const COLLECTION = 'usuarios';
// PATCH /api/users/me/onboarding
const completeOnboarding = async (req, res) => {
    try {
        const user = req.user;
        await firebase_1.db.collection(COLLECTION).doc(user.uid).update({ onboardingCompleted: true });
        res.status(204).send();
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
};
exports.completeOnboarding = completeOnboarding;
