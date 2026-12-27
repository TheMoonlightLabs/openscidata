import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseArxivAtom,
  parsePubmedSummary,
  parseClimateTelemetry,
  synthesizeCrossDisciplinary
} from '../src/engine.mjs';

describe('OpenSciData Normalizer & Synthesis Engine', () => {
  it('correctly parses arXiv Atom XML feed into clean structured objects', () => {
    const sampleArxivXml = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xmlns:arxiv="http://arxiv.org/schemas/atom">
  <entry>
    <id>http://arxiv.org/abs/2301.00001v1</id>
    <title> Machine Learning for Climate Adaptation Genomics </title>
    <summary> We explore climate models coupled with CRISPR trait prediction. </summary>
    <published>2023-01-01T12:00:00Z</published>
    <updated>2023-01-02T12:00:00Z</updated>
    <author><name>Alice Smith</name></author>
    <author><name>Bob Jones</name></author>
    <category term="q-bio.GN"/>
    <category term="cs.LG"/>
    <arxiv:doi>10.1000/arxiv.2301.00001</arxiv:doi>
    <arxiv:comment>12 pages, 4 figures</arxiv:comment>
    <link href="https://arxiv.org/pdf/2301.00001v1.pdf" rel="related" type="application/pdf" title="pdf"/>
  </entry>
</feed>`;

    const parsed = parseArxivAtom(sampleArxivXml);
    assert.equal(parsed.total, 1);
    const item = parsed.results[0];
    assert.equal(item.source, 'arxiv');
    assert.equal(item.id, '2301.00001');
    assert.equal(item.title, 'Machine Learning for Climate Adaptation Genomics');
    assert.equal(item.abstract, 'We explore climate models coupled with CRISPR trait prediction.');
    assert.deepEqual(item.authors, ['Alice Smith', 'Bob Jones']);
    assert.deepEqual(item.categories, ['q-bio.GN', 'cs.LG']);
    assert.equal(item.doi, '10.1000/arxiv.2301.00001');
    assert.equal(item.comment, '12 pages, 4 figures');
    assert.ok(item.pdf_url.includes('pdf'));
  });

  it('correctly parses PubMed E-utilities JSON summary', () => {
    const samplePubmed = {
      result: {
        uids: ['34000000'],
        '34000000': {
          uid: '34000000',
          title: 'Elevated lipoprotein(a) and cardiovascular resilience.',
          abstract: 'Investigating lipoprotein metrics across varied populations.',
          source: 'Eur Heart J',
          fulljournalname: 'European heart journal',
          pubdate: '2021 Jun 7',
          authors: [{ name: 'Tsimikas S' }],
          articleids: [
            { idtype: 'pubmed', value: '34000000' },
            { idtype: 'doi', value: '10.1093/eurheartj/ehab251' },
            { idtype: 'pmc', value: 'PMC8000000' }
          ]
        }
      }
    };

    const parsed = parsePubmedSummary(samplePubmed);
    assert.equal(parsed.total, 1);
    const item = parsed.results[0];
    assert.equal(item.source, 'pubmed');
    assert.equal(item.id, '34000000');
    assert.equal(item.title, 'Elevated lipoprotein(a) and cardiovascular resilience.');
    assert.deepEqual(item.authors, ['Tsimikas S']);
    assert.equal(item.doi, '10.1093/eurheartj/ehab251');
    assert.equal(item.pmc_id, 'PMC8000000');
    assert.ok(item.pdf_url.includes('PMC8000000/pdf'));
  });

  it('correctly parses Open-Meteo climate time series telemetry', () => {
    const sampleClimate = {
      latitude: 52.52,
      longitude: 13.41,
      elevation: 38.0,
      timezone: 'GMT',
      daily_units: { time: 'iso8601', temperature_2m_mean: '°C' },
      daily: {
        time: ['2023-01-01', '2023-01-02', '2023-01-03'],
        temperature_2m_mean: [12.0, 14.0, 10.0],
        temperature_2m_max: [15.0, 17.0, 12.0],
        temperature_2m_min: [9.0, 11.0, 8.0],
        precipitation_sum: [0.0, 2.5, 5.0]
      }
    };

    const parsed = parseClimateTelemetry(sampleClimate);
    assert.equal(parsed.source, 'open-meteo');
    assert.equal(parsed.datapoints_count, 3);
    assert.equal(parsed.series[0].date, '2023-01-01');
    assert.equal(parsed.series[0].temp_mean_c, 12.0);
    assert.equal(parsed.series[1].precipitation_mm, 2.5);
  });

  it('synthesizes scientific literature with climate telemetry', () => {
    const papers = [
      { title: 'Genomics of Drought and Climate Resilience in Crops', abstract: 'Plant CRISPR modifications improve adaptation to extreme temperature.' },
      { title: 'Pathogen Vector Shifts Under Global Climate Warming', abstract: 'Mosquito microbiome shifts with rising temperature trends.' }
    ];

    const climateData = {
      series: [
        { temp_mean_c: 20.0 },
        { temp_mean_c: 24.0 },
        { temp_mean_c: 22.0 }
      ]
    };

    const synthesis = synthesizeCrossDisciplinary(papers, climateData);
    assert.equal(synthesis.paper_corpus_size, 2);
    assert.equal(synthesis.climate_observations_size, 3);
    assert.equal(synthesis.climate_summary.mean_temperature_c, 22.0);
    assert.equal(synthesis.climate_summary.min_temperature_c, 20.0);
    assert.equal(synthesis.climate_summary.max_temperature_c, 24.0);
    assert.ok(synthesis.keyword_correlation.climate >= 2);
    assert.ok(synthesis.keyword_correlation.temperature >= 2);
    assert.ok(synthesis.keyword_correlation.crispr >= 1);
  });
});
