/**
 * Removes all non-numeric characters from a string.
 * Useful for comparing formatted process numbers (CNJ) with raw versions.
 */
export const sanitizeCNJ = (cnj: string): string => {
    if (!cnj) return '';
    return cnj.replace(/\D/g, '');
};

/**
 * Formats a 20-digit string into CNJ mask (0000000-00.0000.0.00.0000).
 * If the value has letters or is not 20 digits, it remains unformatted.
 */
export const formatCNJ = (value: string): string => {
    if (!value) return '';
    const digits = value.replace(/\D/g, '');

    // Check if it's exactly 20 digits and contains no letters
    if (digits.length === 20 && !/[a-zA-Z]/.test(value)) {
        return digits.replace(
            /(\d{7})(\d{2})(\d{4})(\d{1})(\d{2})(\d{4})/,
            '$1-$2.$3.$4.$5.$6'
        );
    }

    return value;
};

export interface TribunalPortalInfo {
    code: string;
    label: string;
    url: string;
}

const STATE_TJ_BY_CNJ_TR: Record<string, string> = {
    '01': 'TJAC', '02': 'TJAL', '03': 'TJAP', '04': 'TJAM', '05': 'TJBA',
    '06': 'TJCE', '07': 'TJDFT', '08': 'TJES', '09': 'TJGO', '10': 'TJMA',
    '11': 'TJMT', '12': 'TJMS', '13': 'TJMG', '14': 'TJPA', '15': 'TJPB',
    '16': 'TJPR', '17': 'TJPE', '18': 'TJPI', '19': 'TJRJ', '20': 'TJRN',
    '21': 'TJRS', '22': 'TJRO', '23': 'TJRR', '24': 'TJSC', '25': 'TJSE',
    '26': 'TJSP', '27': 'TJTO',
};

const TRIBUNAL_PORTALS: Record<string, string> = {
    TJRJ: 'https://www3.tjrj.jus.br/consultaprocessual/#/consultapublica',
    TJMG: 'https://pje-consulta-publica.tjmg.jus.br/',
    TJSP: 'https://esaj.tjsp.jus.br/cpopg/open.do',
    TJES: 'https://pje.tjes.jus.br/pje/ConsultaPublica/listView.seam',
    TJDFT: 'https://pje-consultapublica.tjdft.jus.br/consultapublica/ConsultaPublica/listView.seam',
    TJPR: 'https://consulta.tjpr.jus.br/projudi_consulta/',
    TJRS: 'https://consulta.tjrs.jus.br/consultaprocessual/',
    TJSC: 'https://eproc1g.tjsc.jus.br/eproc/externo_controlador.php?acao=processo_consulta_publica',
    TJBA: 'https://consultapublicapje.tjba.jus.br/pje/ConsultaPublica/listView.seam',
    TJPE: 'https://pje.cloud.tjpe.jus.br/1g/ConsultaPublica/listView.seam',
    TJCE: 'https://esaj.tjce.jus.br/cpopg/open.do',
    TJGO: 'https://projudi.tjgo.jus.br/BuscaProcesso',
    TRF1: 'https://pje1g.trf1.jus.br/consultapublica/ConsultaPublica/listView.seam',
    TRF2: 'https://eproc.trf2.jus.br/eproc/externo_controlador.php?acao=processo_consulta_publica',
    TRF3: 'https://pje1g.trf3.jus.br/pje/ConsultaPublica/listView.seam',
    TRF4: 'https://consulta.trf4.jus.br/trf4/controlador.php?acao=consulta_processual_pesquisa',
    TRF5: 'https://pje.trf5.jus.br/pjeconsulta/ConsultaPublica/listView.seam',
    TRF6: 'https://eproc1g.trf6.jus.br/eproc/externo_controlador.php?acao=processo_consulta_publica',
    TRT1: 'https://pje.trt1.jus.br/consultaprocessual/',
    TRT2: 'https://pje.trt2.jus.br/consultaprocessual/',
    TRT3: 'https://pje.trt3.jus.br/consultaprocessual/',
    TRT15: 'https://pje.trt15.jus.br/consultaprocessual/',
    STJ: 'https://processo.stj.jus.br/processo/pesquisa/',
    STF: 'https://portal.stf.jus.br/processos/',
    TST: 'https://consultaprocessual.tst.jus.br/consultaProcessual/',
};

/**
 * Infers the tribunal code from an explicit tribunal string, a 20-digit CNJ number, or UF,
 * and returns the corresponding official consultation portal URL.
 */
export const getTribunalPortal = (tribunal?: string, cnj?: string, uf?: string): TribunalPortalInfo | null => {
    let code = (tribunal || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');

    if (!code && cnj) {
        const digits = sanitizeCNJ(cnj);
        if (digits.length === 20) {
            const j = digits.charAt(13);
            const tr = digits.slice(14, 16);
            if (j === '8' && STATE_TJ_BY_CNJ_TR[tr]) {
                code = STATE_TJ_BY_CNJ_TR[tr];
            } else if (j === '4') {
                const trNum = parseInt(tr, 10);
                if (trNum >= 1 && trNum <= 6) code = `TRF${trNum}`;
            } else if (j === '5') {
                const trNum = parseInt(tr, 10);
                if (trNum >= 1 && trNum <= 24) code = `TRT${trNum}`;
            } else if (j === '3') {
                code = 'STJ';
            } else if (j === '1') {
                code = 'STF';
            }
        }
    }

    if (!code && uf) {
        const cleanUf = uf.trim().toUpperCase();
        if (cleanUf === 'DF') {
            code = 'TJDFT';
        } else if (cleanUf.length === 2) {
            code = `TJ${cleanUf}`;
        }
    }

    if (!code) return null;

    if (TRIBUNAL_PORTALS[code]) {
        return {
            code,
            label: `Portal ${code}`,
            url: TRIBUNAL_PORTALS[code],
        };
    }

    if (/^TRT\d{1,2}$/.test(code)) {
        return {
            code,
            label: `Portal ${code}`,
            url: `https://pje.${code.toLowerCase()}.jus.br/consultaprocessual/`,
        };
    }

    if (/^TJ[A-Z]{2}$/.test(code)) {
        return {
            code,
            label: `Portal ${code}`,
            url: `https://www.${code.toLowerCase()}.jus.br/`,
        };
    }

    return {
        code,
        label: `Consultar ${code}`,
        url: `https://www.google.com/search?q=${encodeURIComponent(`${code} consulta processual`)}`,
    };
};
