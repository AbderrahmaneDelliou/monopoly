/** Serves the built client. Its build leaves a compressed copy next to every text file. */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import express, { type RequestHandler } from 'express';

const ENCODINGS = [
  ['br', '.br'],
  ['gzip', '.gz'],
] as const;

/** Sends the compressed copy instead when there is one, which matters a lot on a home connection. */
function preferCompressed(folder: string): RequestHandler {
  return (req, res, next) => {
    const path = req.path === '/' ? '/index.html' : req.path;
    if (!/^\/[\w./-]+\.(js|css|html|svg)$/.test(path) || path.includes('..')) return next();
    res.vary('Accept-Encoding');
    const match = ENCODINGS.find(
      ([name, extension]) => req.acceptsEncodings(name) && existsSync(join(folder, path + extension)),
    );
    if (match) {
      res.type(path.slice(path.lastIndexOf('.')));
      res.setHeader('Content-Encoding', match[0]);
      req.url = path + match[1];
    }
    next();
  };
}

export function serveClient(folder: string): RequestHandler[] {
  return [
    preferCompressed(folder),
    // Android reads /.well-known/assetlinks.json here, and folders with a dot are hidden by default.
    express.static(folder, {
      dotfiles: 'allow',
      setHeaders: (res, path) => {
        // Names in /assets change with their content, so browsers never need to ask again.
        const isAsset = /[\\/]assets[\\/]/.test(path);
        res.setHeader('Cache-Control', isAsset ? 'public, max-age=31536000, immutable' : 'no-cache');
      },
    }),
  ];
}
