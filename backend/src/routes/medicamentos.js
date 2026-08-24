const express = require('express');
const router = express.Router();
const Medicamento = require('../models/Medicamento');
const autenticarToken = require('../middleware/auth');

// Todas as rotas de medicamentos são protegidas pelo token do usuário
router.use(autenticarToken);

// GET /api/medicamentos - Listar medicamentos do usuário logado
router.get('/', async (req, res) => {
  try {
    const medicamentos = await Medicamento.findAll({
      where: { usuarioId: req.usuario.id, ativo: true },
      order: [['horario', 'ASC']]
    });
    res.json(medicamentos);
  } catch (error) {
    res.status(500).json({ mensagem: 'Erro interno ao buscar medicamentos.' });
  }
});

// POST /api/medicamentos - Criar novo medicamento
router.post('/', async (req, res) => {
  try {
    let { nome, dosagem, horario, frequencia, instrucoes } = req.body;

    if (!nome || !dosagem || !horario) {
      return res.status(400).json({ mensagem: 'Nome, dosagem e horário são obrigatórios.' });
    }

    const novoMedicamento = await Medicamento.create({
      nome: String(nome).trim(),
      dosagem: String(dosagem).trim(),
      horario: String(horario).trim(),
      frequencia: frequencia ? String(frequencia).trim() : '1x ao dia',
      instrucoes: instrucoes ? String(instrucoes).trim() : '',
      tomadoHoje: false,
      ativo: true,
      usuarioId: req.usuario.id
    });

    res.status(201).json(novoMedicamento);
  } catch (error) {
    res.status(500).json({ mensagem: 'Erro interno ao cadastrar medicamento.' });
  }
});

// PATCH /api/medicamentos/:id/tomar - Alternar status de dose tomada hoje
router.patch('/:id/tomar', async (req, res) => {
  try {
    const { id } = req.params;
    const medicamento = await Medicamento.findOne({
      where: { id, usuarioId: req.usuario.id }
    });

    if (!medicamento) {
      return res.status(404).json({ mensagem: 'Medicamento não encontrado.' });
    }

    medicamento.tomadoHoje = !medicamento.tomadoHoje;
    await medicamento.save();

    res.json(medicamento);
  } catch (error) {
    res.status(500).json({ mensagem: 'Erro interno ao registrar dose.' });
  }
});

// PUT /api/medicamentos/:id - Atualizar dados do medicamento
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { nome, dosagem, horario, frequencia, instrucoes } = req.body;

    const medicamento = await Medicamento.findOne({
      where: { id, usuarioId: req.usuario.id }
    });

    if (!medicamento) {
      return res.status(404).json({ mensagem: 'Medicamento não encontrado.' });
    }

    if (nome) medicamento.nome = String(nome).trim();
    if (dosagem) medicamento.dosagem = String(dosagem).trim();
    if (horario) medicamento.horario = String(horario).trim();
    if (frequencia) medicamento.frequencia = String(frequencia).trim();
    if (instrucoes !== undefined) medicamento.instrucoes = String(instrucoes).trim();

    await medicamento.save();
    res.json(medicamento);
  } catch (error) {
    res.status(500).json({ mensagem: 'Erro interno ao atualizar medicamento.' });
  }
});

// DELETE /api/medicamentos/:id - Desativar/excluir medicamento
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const medicamento = await Medicamento.findOne({
      where: { id, usuarioId: req.usuario.id }
    });

    if (!medicamento) {
      return res.status(404).json({ mensagem: 'Medicamento não encontrado.' });
    }

    // Soft delete para manter integridade
    medicamento.ativo = false;
    await medicamento.save();

    res.json({ mensagem: 'Medicamento removido com sucesso!' });
  } catch (error) {
    res.status(500).json({ mensagem: 'Erro interno ao remover medicamento.' });
  }
});

module.exports = router;
