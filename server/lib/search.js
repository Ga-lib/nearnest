import { boxPolygon } from './geo.js';

const SORTS = {
  price_asc: { price: 1, _id: 1 },
  price_desc: { price: -1, _id: 1 },
  newest: { createdAt: -1, _id: 1 },
  distance: { distance: 1, _id: 1 },
};

export function buildFilter(q) {
  const filter = { status: 'active' };
  if (q.type) filter.type = q.type;
  if (q.area) filter.area = q.area;
  if (q.rooms !== undefined) filter.rooms = { $gte: q.rooms };
  for (const [field, min, max] of [['price', q.minPrice, q.maxPrice], ['sizeSqft', q.minSize, q.maxSize]]) {
    if (min === undefined && max === undefined) continue;
    filter[field] = { ...(min !== undefined && { $gte: min }), ...(max !== undefined && { $lte: max }) };
  }
  if (q.bbox) filter.publicLocation = { $geoWithin: { $geometry: boxPolygon(q.bbox) } };
  return filter;
}

export function buildPipeline(q) {
  const filter = buildFilter(q);
  const hasCentre = q.lat !== undefined && q.lng !== undefined;
  const sort = q.sort ?? (hasCentre ? 'distance' : 'newest');
  const first = hasCentre
    ? {
        $geoNear: {
          near: { type: 'Point', coordinates: [q.lng, q.lat] },
          key: 'publicLocation',
          distanceField: 'distance',
          spherical: true,
          query: filter,
          ...(q.radiusKm !== undefined && { maxDistance: q.radiusKm * 1000 }),
        },
      }
    : { $match: filter };
  return [
    first,
    {
      $facet: {
        items: [{ $sort: SORTS[sort] }, { $skip: (q.page - 1) * q.limit }, { $limit: q.limit }],
        count: [{ $count: 'total' }],
      },
    },
  ];
}
