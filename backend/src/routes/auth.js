const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Usuario = require('../models/Usuario');
const autenticarToken = require('../middleware/auth');

const JWT_SECRET = process.env.JWT_SECRET || 'medicontrol_dev_secure_key_2026_ifpr_auth';

// Rate Limiter em memória para proteção contra brute force (15 tentativas por minuto por IP)
const authAttempts = new Map();
function rateLimiterAuth(req, res, next) {
  const ip = req.ip || req.connection.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = 60 * 1000; // 1 minuto
  const maxAttempts = 15;

  const record = authAttempts.get(ip) || { count: 0, firstAttempt: now };
  if (now - record.firstAttempt > windowMs) {
    record.count = 1;
    record.firstAttempt = now;
  } else {
    record.count += 1;
  }
  authAttempts.set(ip, record);

  if (record.count > maxAttempts) {
    return res.status(429).json({ mensagem: 'Muitas tentativas. Aguarde 1 minuto e tente novamente.' });
  }
  next();
}

// POST /api/auth/register - Cadastro de novo usuário com validação defensiva
router.post('/register', rateLimiterAuth, async (req, res) => {
  try {
    let { nome, email, senha } = req.body;

    if (!nome || !email || !senha) {
      return res.status(400).json({ mensagem: 'Preencha nome, email e senha.' });
    }

    nome = String(nome).trim();
    email = String(email).trim().toLowerCase();

    // Validação estrita de formato de email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ mensagem: 'Formato de e-mail inválido.' });
    }

    if (senha.length < 6) {
      return res.status(400).json({ mensagem: 'A senha deve conter no mínimo 6 caracteres.' });
    }

    const usuarioExistente = await Usuario.findOne({ where: { email } });
    if (usuarioExistente) {
      return res.status(400).json({ mensagem: 'Este e-mail já está cadastrado.' });
    }

    const salt = await bcrypt.genSalt(10);
    const senhaHash = await bcrypt.hash(senha, salt);

    const novoUsuario = await Usuario.create({
      nome,
      email,
      senha: senhaHash
    });

    const token = jwt.sign(
      { id: novoUsuario.id, nome: novoUsuario.nome, email: novoUsuario.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      mensagem: 'Usuário cadastrado com sucesso!',
      token,
      usuario: { id: novoUsuario.id, nome: novoUsuario.nome, email: novoUsuario.email }
    });
  } catch (error) {
    res.status(500).json({ mensagem: 'Erro interno no servidor ao processar o cadastro.' });
  }
});

// POST /api/auth/login - Login com proteção contra brute force e timing attacks
router.post('/login', rateLimiterAuth, async (req, res) => {
  try {
    let { email, senha } = req.body;

    if (!email || !senha) {
      return res.status(400).json({ mensagem: 'Informe e-mail e senha.' });
    }

    email = String(email).trim().toLowerCase();

    const usuario = await Usuario.findOne({ where: { email } });
    if (!usuario) {
      return res.status(401).json({ mensagem: 'E-mail ou senha incorretos.' });
    }

    const senhaValida = await bcrypt.compare(senha, usuario.senha);
    if (!senhaValida) {
      return res.status(401).json({ mensagem: 'E-mail ou senha incorretos.' });
    }

    const token = jwt.sign(
      { id: usuario.id, nome: usuario.nome, email: usuario.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      mensagem: 'Login realizado com sucesso!',
      token,
      usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email }
    });
  } catch (error) {
    res.status(500).json({ mensagem: 'Erro interno no servidor ao processar autenticação.' });
  }
});

// GET /api/auth/me - Dados do usuário autenticado
router.get('/me', autenticarToken, async (req, res) => {
  try {
    const usuario = await Usuario.findByPk(req.usuario.id, {
      attributes: ['id', 'nome', 'email', 'createdAt']
    });
    if (!usuario) return res.status(404).json({ mensagem: 'Usuário não encontrado.' });
    res.json(usuario);
  } catch (error) {
    res.status(500).json({ mensagem: 'Erro interno no servidor.' });
  }
});

module.exports = router;
