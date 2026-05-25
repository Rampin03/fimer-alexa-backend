const express = require('express');
const axios = require('axios');
const cors = require('cors');

const app = express();
app.use(cors());

const LOGGER_IP = process.env.LOGGER_IP || '192.168.8.249';
const USER = process.env.FIMER_USER;
const PASS = process.env.FIMER_PASS;

if (!USER || !PASS) {
  console.error('⚠️  Errore: FIMER_USER e FIMER_PASS non impostati!');
  process.exit(1);
}

const auth = Buffer.from(`${USER}:${PASS}`).toString('base64');

app.get('/api/solar-production', async (req, res) => {
  try {
    const response = await axios.get(
      `http://${LOGGER_IP}/v1/livedata/values`,
      {
        headers: { 'Authorization': `Basic ${auth}` },
        timeout: 5000
      }
    );

    const data = response.data;
    const inverter = data['132174-3P81-0921'];
    const meter = data['116407-3N52-4820'];

    const getValue = (points, name) => {
      const point = points.find(p => p.name === name);
      return point ? point.value : null;
    };

    const powerW = Math.round(getValue(inverter.points, 'Pgrid') || 0);
    const energyTodayWh = getValue(inverter.points, 'E0_runtime') || 0;
    const energyTodayKwh = (energyTodayWh / 1000).toFixed(2);
    const lifetimeWh = getValue(inverter.points, 'ETotal') || 0;
    const lifetimeKwh = (lifetimeWh / 1000000).toFixed(2);
    
    const consumeW = Math.round(getValue(meter.points, 'HousePgrid_Tot') || 0);
    const consumeTodayWh = getValue(meter.points, 'E7_runtime') || 0;
    const consumeTodayKwh = (consumeTodayWh / 1000).toFixed(2);
    
    const exportedTodayWh = getValue(meter.points, 'E3_runtime') || 0;
    const exportedTodayKwh = (exportedTodayWh / 1000).toFixed(2);

    res.json({
      success: true,
      production: {
        power_w: powerW,
        energy_today_kwh: energyTodayKwh,
        energy_lifetime_kwh: lifetimeKwh
      },
      consumption: {
        power_w: consumeW,
        energy_today_kwh: consumeTodayKwh
      },
      export: {
        energy_today_kwh: exportedTodayKwh
      },
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Errore:', error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Backend avviato su porta ${PORT}`);
});
