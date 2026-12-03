const coconutImg = require('../../assets/services/coconut.png');
const mangoImg = require('../../assets/services/mango.png');
const arecaImg = require('../../assets/services/areca.png');
const jackfruitImg = require('../../assets/services/jackfruit.jpg');
const palmImg = require('../../assets/services/palm.jpg');
const trimImg = require('../../assets/services/trim.jpg');

export function getServiceImageSource(svcOrBooking) {
  if (!svcOrBooking) return coconutImg;
  const imgUrl = svcOrBooking.image_url || svcOrBooking.image;
  if (typeof imgUrl === 'string' && (imgUrl.startsWith('data:image') || imgUrl.startsWith('http'))) {
    return { uri: imgUrl };
  }
  const id = String(svcOrBooking.id || svcOrBooking.service_id || svcOrBooking.serviceId || '').toLowerCase();
  const name = String(svcOrBooking.name || svcOrBooking.service_name || svcOrBooking.serviceName || '').toLowerCase();

  if (id === 'svc_mango' || name.includes('mango')) return mangoImg;
  if (id === 'svc_areca' || name.includes('areca') || name.includes('supari')) return arecaImg;
  if (id === 'svc_jackfruit' || name.includes('jackfruit')) return jackfruitImg;
  if (id === 'svc_palm' || name.includes('palm')) return palmImg;
  if (id === 'svc_trim' || name.includes('trim') || name.includes('branch') || name.includes('chainsaw')) return trimImg;
  return coconutImg;
}

export function getCleanServiceIcon(svc, fallback = '🌴') {
  if (!svc) return fallback;
  const raw = typeof svc === 'string' ? svc : svc.icon;
  if (raw && typeof raw === 'string' && !raw.includes('?') && !raw.startsWith('data:') && !raw.startsWith('http') && raw.length <= 10) {
    return raw;
  }
  const name = String(typeof svc === 'object' ? (svc.name || svc.service_name || '') : svc).toLowerCase();
  if (name.includes('coconut')) return '🥥';
  if (name.includes('areca') || name.includes('supari')) return '🌰';
  if (name.includes('mango')) return '🥭';
  if (name.includes('jackfruit')) return '🍈';
  if (name.includes('palm')) return '🌿';
  if (name.includes('trim') || name.includes('branch')) return '✂️';
  return fallback;
}

export function normalizeTaluka(taluka) {
  if (!taluka || typeof taluka !== 'string') return 'North Goa';
  const clean = taluka.trim();
  if (['North Goa', 'South Goa', 'Kushavati'].includes(clean)) return clean;
  const lower = clean.toLowerCase();
  if (lower.includes('south') || ['salcete', 'mormugao', 'quepem', 'sanguem', 'canacona'].some((x) => lower.includes(x))) {
    return 'South Goa';
  }
  if (lower.includes('central') || lower.includes('kushavati') || ['tiswadi', 'ponda'].some((x) => lower.includes(x))) {
    return 'Kushavati';
  }
  return 'North Goa';
}

const DAY_NAME_TO_INDEX = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

export function getTalukaDayConfig(talukaName, bookingType = 'standard', sched = null) {
  if (bookingType === 'urgent') {
    return {
      allowedIndices: [1, 2, 3, 4, 5, 6],
      dayNames: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      description: 'Monday to Saturday (All days except Sunday)',
    };
  }
  const clean = (talukaName || '').toLowerCase();
  let days = [];
  if (clean.includes('north')) {
    days = sched?.north_days || sched?.northDays || ['Monday', 'Tuesday', 'Wednesday'];
  } else if (clean.includes('kushavati')) {
    days = sched?.kushavati_days || sched?.kushavatiDays || ['Saturday'];
  } else {
    days = sched?.south_days || sched?.southDays || ['Thursday', 'Friday'];
  }
  const allowedIndices = days.map((d) => DAY_NAME_TO_INDEX[d]).filter((idx) => idx !== undefined);
  return {
    allowedIndices: allowedIndices.length ? allowedIndices : [1, 2, 3],
    dayNames: days,
    description: days.join(', '),
  };
}
