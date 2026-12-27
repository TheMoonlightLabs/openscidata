// OpenSciData Core Normalizer & Adapter Engine
// Zero-dependency module for harmonizing arXiv Atom XML, PubMed E-utilities JSON/XML,
// and Open-Meteo Climate Historical/Forecast JSON into a unified OpenSciSchema.

export function parseArxivAtom(xmlString) {
  if (typeof xmlString !== 'string') {
    throw new TypeError('Expected xmlString to be a string');
  }

  const entries = [];
  const entryMatches = xmlString.match(/<entry[\s\S]*?<\/entry>/g) || [];

  for (const entryXml of entryMatches) {
    const idMatch = entryXml.match(/<id>([\s\S]*?)<\/id>/);
    const titleMatch = entryXml.match(/<title>([\s\S]*?)<\/title>/);
    const summaryMatch = entryXml.match(/<summary>([\s\S]*?)<\/summary>/);
    const publishedMatch = entryXml.match(/<published>([\s\S]*?)<\/published>/);
    const updatedMatch = entryXml.match(/<updated>([\s\S]*?)<\/updated>/);
    const doiMatch = entryXml.match(/<arxiv:doi[\s\S]*?>([\s\S]*?)<\/arxiv:doi>/);
    const commentMatch = entryXml.match(/<arxiv:comment[\s\S]*?>([\s\S]*?)<\/arxiv:comment>/);

    // Extract authors
    const authorMatches = entryXml.match(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>[\s\S]*?<\/author>/g) || [];
    const authors = authorMatches.map(a => {
      const nameMatch = a.match(/<name>([\s\S]*?)<\/name>/);
      return nameMatch ? nameMatch[1].trim() : '';
    }).filter(Boolean);

    // Extract categories
    const categoryMatches = entryXml.match(/<category term="([^"]+)"/g) || [];
    const categories = categoryMatches.map(c => {
      const match = c.match(/term="([^"]+)"/);
      return match ? match[1] : '';
    }).filter(Boolean);

    // Extract pdf link
    const pdfMatch = entryXml.match(/<link[^>]*title="pdf"[^>]*href="([^"]+)"/) ||
                     entryXml.match(/<link[^>]*href="([^"]+)"[^>]*title="pdf"/);

    const rawId = idMatch ? idMatch[1].trim() : '';
    // Normalize arXiv identifier e.g. "http://arxiv.org/abs/2101.12345v1" -> "2101.12345"
    const arxivId = rawId.replace(/^https?:\/\/arxiv\.org\/abs\//, '').replace(/v\d+$/, '');

    entries.push({
      source: 'arxiv',
      id: arxivId || rawId,
      raw_id: rawId,
      title: titleMatch ? cleanText(titleMatch[1]) : '',
      abstract: summaryMatch ? cleanText(summaryMatch[1]) : '',
      authors,
      categories,
      published_at: publishedMatch ? publishedMatch[1].trim() : null,
      updated_at: updatedMatch ? updatedMatch[1].trim() : null,
      doi: doiMatch ? doiMatch[1].trim() : null,
      comment: commentMatch ? cleanText(commentMatch[1]) : null,
      pdf_url: pdfMatch ? pdfMatch[1] : (arxivId ? `https://arxiv.org/pdf/${arxivId}.pdf` : null),
      landing_url: rawId || (arxivId ? `https://arxiv.org/abs/${arxivId}` : null)
    });
  }

  return {
    total: entries.length,
    results: entries
  };
}

export function parsePubmedSummary(jsonObj) {
  if (!jsonObj || typeof jsonObj !== 'object') {
    throw new TypeError('Expected jsonObj to be a valid object');
  }

  const result = jsonObj.result || {};
  const uids = result.uids || [];
  const entries = [];

  for (const uid of uids) {
    const item = result[uid];
    if (!item || typeof item !== 'object') continue;

    const authors = (item.authors || []).map(a => a.name).filter(Boolean);
    const articleIds = item.articleids || [];
    let doi = null;
    let pmc = null;

    for (const aid of articleIds) {
      if (aid.idtype === 'doi') doi = aid.value;
      if (aid.idtype === 'pmc') pmc = aid.value;
    }

    entries.push({
      source: 'pubmed',
      id: uid,
      raw_id: `PMID:${uid}`,
      title: cleanText(item.title || ''),
      abstract: cleanText(item.abstract || item.sorttitle || ''),
      authors,
      journal: item.fulljournalname || item.source || '',
      pubdate: item.pubdate || item.sortpubdate || null,
      doi,
      pmc_id: pmc,
      pdf_url: pmc ? `https://www.ncbi.nlm.nih.gov/pmc/articles/${pmc}/pdf/` : null,
      landing_url: `https://pubmed.ncbi.nlm.nih.gov/${uid}/`
    });
  }

  return {
    total: entries.length,
    results: entries
  };
}

export function parseClimateTelemetry(jsonObj) {
  if (!jsonObj || typeof jsonObj !== 'object') {
    throw new TypeError('Expected jsonObj to be a valid object');
  }

  const latitude = jsonObj.latitude;
  const longitude = jsonObj.longitude;
  const elevation = jsonObj.elevation;
  const timezone = jsonObj.timezone || 'UTC';
  const daily = jsonObj.daily || {};
  const hourly = jsonObj.hourly || {};
  const dailyUnits = jsonObj.daily_units || {};

  const timeSeries = [];
  const times = daily.time || [];
  const meanTemps = daily.temperature_2m_mean || [];
  const maxTemps = daily.temperature_2m_max || [];
  const minTemps = daily.temperature_2m_min || [];
  const precipitations = daily.precipitation_sum || [];

  for (let i = 0; i < times.length; i++) {
    timeSeries.push({
      date: times[i],
      temp_mean_c: meanTemps[i] ?? null,
      temp_max_c: maxTemps[i] ?? null,
      temp_min_c: minTemps[i] ?? null,
      precipitation_mm: precipitations[i] ?? null
    });
  }

  return {
    source: 'open-meteo',
    coordinates: { latitude, longitude, elevation },
    timezone,
    units: dailyUnits,
    datapoints_count: timeSeries.length,
    series: timeSeries
  };
}

export function synthesizeCrossDisciplinary(papers, climateData) {
  // Synthesizes literature findings with climate time-series observations
  const papersCount = Array.isArray(papers) ? papers.length : 0;
  const climatePoints = climateData && Array.isArray(climateData.series) ? climateData.series.length : 0;

  // Extract common environmental/biotech keywords across papers
  const keywordFrequency = {};
  const targetKeywords = [
    'climate', 'temperature', 'drought', 'precipitation', 'adaptation',
    'carbon', 'ecosystem', 'pathogen', 'vector', 'microbiome', 'crispr',
    'phenotype', 'resilience', 'biodiversity', 'genomics', 'metabolism'
  ];

  if (Array.isArray(papers)) {
    for (const p of papers) {
      const text = `${p.title} ${p.abstract || ''}`.toLowerCase();
      for (const kw of targetKeywords) {
        if (text.includes(kw)) {
          keywordFrequency[kw] = (keywordFrequency[kw] || 0) + 1;
        }
      }
    }
  }

  // Calculate climate trend summary if climate series available
  let climateTrend = null;
  if (climatePoints > 0) {
    const temps = climateData.series.map(s => s.temp_mean_c).filter(t => t !== null && typeof t === 'number');
    if (temps.length > 0) {
      const avg = temps.reduce((a, b) => a + b, 0) / temps.length;
      const min = Math.min(...temps);
      const max = Math.max(...temps);
      climateTrend = {
        mean_temperature_c: Number(avg.toFixed(2)),
        min_temperature_c: min,
        max_temperature_c: max,
        sample_days: temps.length
      };
    }
  }

  return {
    harmonized_at: new Date().toISOString(),
    paper_corpus_size: papersCount,
    climate_observations_size: climatePoints,
    keyword_correlation: keywordFrequency,
    climate_summary: climateTrend,
    status: 'synthesized'
  };
}

function cleanText(str) {
  if (!str) return '';
  return str
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
