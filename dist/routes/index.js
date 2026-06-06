"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const platos_routes_1 = __importDefault(require("./platos.routes"));
const categorias_routes_1 = __importDefault(require("./categorias.routes"));
const auth_routes_1 = __importDefault(require("./auth.routes"));
const catalogs_routes_1 = __importDefault(require("./catalogs.routes"));
const users_routes_1 = __importDefault(require("./users.routes"));
const router = (0, express_1.Router)();
router.use('/auth', auth_routes_1.default);
router.use('/platos', platos_routes_1.default);
router.use('/categorias', categorias_routes_1.default);
router.use('/catalogs', catalogs_routes_1.default);
router.use('/users', users_routes_1.default);
exports.default = router;
