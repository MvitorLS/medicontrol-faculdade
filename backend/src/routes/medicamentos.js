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
    res.status(500).json({ mensagem: 'Erro ao buscar medicamentos.', erro: error.message });
  }
});

// POST /api/medicamentos - Criar novo medicamento
router.post('/', async (req, res) => {
  try {
    const { nome, dosagem, horario, frequencia, instrucoes } = req.body;

    if (!nome || !dosagem || !horario) {
      return res.status(400).json({ mensagem: 'Nome, dosagem e horário são obrigatórios.' });
    }

    const novoMedicamento = await Medicamento.create({
      nome,
      dosagem,
      horario,
      frequencia: frequencia || '1x ao dia',
      instrucoes: instrucoes || '',
      tomadoHoje: false,
      ativo: true,
      usuarioId: req.usuario.id
    });

    res.status(201).json(novoMedicamento);
  } catch (error) {
    res.status(500).json({ mensagem: 'Erro ao cadastrar medicamento.', erro: error.message });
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
    res.status(500).json({ mensagem: 'Erro ao registrar dose.', erro: error.message });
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

    medicamento.nome = nome || medicamento.nome;
    medicamento.dosagem = dosagem || medicamento.dosagem;
    medicamento.horario = horario || medicamento.horario;
    medicamento.frequencia = frequencia || medicamento.frequencia;
    medicamento.instrucoes = instrucoes !== undefined ? instrucoes : medicamento.instrucoes;

    await medicamento.save();
    res.json(medicamento);
  } catch (error) {
    res.status(500).json({ mensagem: 'Erro ao atualizar medicamento.', erro: error.message });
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

    // Soft delete para manter histórico
    medicamento.ativo = false;
    await medicamento.save();

    res.json({ mensagem: 'Medicamento removido com sucesso!' });
  } catch (error) {
    res.status(500).json({ mensagem: 'Erro ao remover medicamento.', erro: error.message });
  }
});

module.exports = router;
