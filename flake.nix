{
  description = "Flake for my personal homepage available at marius.niveri.dev";
  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    bun2nix = {
      url = "github:nix-community/bun2nix";
      inputs.nixpkgs.follows = "nixpkgs";
    };
  };
  nixConfig = {
    extra-trusted-substituters = [
      "https://nix-community.cachix.org"
      "https://nix-cache.niveri.dev"
    ];
    extra-trusted-public-keys = [
      "nix-community.cachix.org-1:mB9FSh9qf2dCimDSUo8Zy7bkq5CX+/rkCWyvRCYg3Fs="
      "nix-cache.niveri.dev:jg3SW6BDJ0sNlPxVu7VzXo3IYa3jKNUutfbYpcKSOB8="
    ];
  };
  outputs = {
    self,
    nixpkgs,
    bun2nix,
    ...
  }: let
    lib = nixpkgs.lib;
    supportedSystems = [
      "x86_64-linux"
      "i686-linux"
      "aarch64-linux"
      "riscv64-linux"
      "aarch64-darwin"
    ];
    forAllSystems = lib.genAttrs supportedSystems;
  in {
    devShell = forAllSystems (
      system: let
        pkgs = import nixpkgs {
          inherit system;
        };
      in
        with pkgs;
          mkShell {
            buildInputs =
              [
                lefthook
                bun
              ]
              ++ lib.optionals stdenv.isLinux [
                stdenv.cc.cc.lib
              ];
            shellHook = ''
              ${lib.optionalString stdenv.isLinux "export LD_LIBRARY_PATH=${lib.makeLibraryPath [stdenv.cc.cc.lib]}:$LD_LIBRARY_PATH"}
              lefthook install
            '';
            ORIGIN = "http://localhost:5173";
          }
    );

    packages = forAllSystems (
      system: let
        pkgs = import nixpkgs {
          inherit system;
        };
      in
        with pkgs; {
          homepage-server = stdenv.mkDerivation {
            pname = "homepage-server";
            version = "0.1.0";
            meta = {
              mainProgram = "homepage-server";
            };
            src = ./.;
            nativeBuildInputs = [
              bun2nix.packages.${system}.default.hook
              makeWrapper
            ];
            bunDeps = bun2nix.packages.${system}.default.fetchBunDeps {
              bunNix = ./bun.nix;
            };
            buildPhase = ''
              export LD_LIBRARY_PATH=${lib.makeLibraryPath [stdenv.cc.cc.lib]}:$LD_LIBRARY_PATH
              bun run build
              bun run check
            '';
            installPhase = ''
              mkdir -p $out/dist
              mkdir -p $out/bin
              makeWrapper ${lib.getExe pkgs.bun} $out/bin/homepage-server \
                --run "cd $out/dist" \
                --add-flags "$out/dist/index.js" \
                --set NODE_ENV production
              cp -R ./build/* $out/dist/
            '';
          };
        }
    );

    nixosModules.homepage-server = {
      config,
      lib,
      pkgs,
      ...
    }:
      with lib; let
        cfg = config.services.homepage-server;
      in {
        options.services.homepage-server = {
          enable = mkEnableOption "Homepage Server service";
          package = mkOption {
            type = types.package;
            default = self.packages.${pkgs.stdenv.hostPlatform.system}.homepage-server;
            description = "The homepage-server package to use.";
          };
          domain = mkOption {
            type = types.singleLineStr;
            default = null;
            description = "The Domain to be used.";
          };
          acmeHost = mkOption {
            type = types.singleLineStr;
            default = null;
            description = "Which wilcard certificate to use";
          };
          port = mkOption {
            type = types.nullOr types.port;
            default = null;
            description = "Port number the server will listen on. Cannot be given when socket is true.";
          };
          socket = mkOption {
            type = types.bool;
            default = false;
            description = "Whether to listen on a Unix socket. Cannot be enabled when port is given.";
          };
        };

        config = mkIf cfg.enable {
          assertions = [
            {
              assertion = (cfg.port != null) || cfg.socket;
              message = "Please provide either a port or enable unix socket.";
            }
            {
              assertion = !((cfg.port != null) && cfg.socket);
              message = "Please do not enable unix socket when providing a port.";
            }
            {
              assertion = config.services.nginx.enable;
              message = "Please enable nginx so the homepage can be served.";
            }
          ];
          systemd.services.homepage-server = {
            description = "Homepage Server";
            after = ["network.target"];
            wantedBy = ["multi-user.target"];
            serviceConfig =
              {
                ExecStart = "${lib.getExe cfg.package}";
                Restart = "always";
                DynamicUser = true;
                PrivateTmp = true;
                ProtectHome = true;
                NoNewPrivileges = true;
                ProtectSystem = "strict";
                Environment =
                  [
                    "NODE_ENV=production"
                    "ORIGIN=https://${cfg.domain}"
                    "ADDRESS_HEADER=x-real-ip"
                  ]
                  ++ lib.optionals (cfg.port != null) [
                    "PORT=${toString cfg.port}"
                  ]
                  ++ lib.optionals cfg.socket [
                    "SOCKET_PATH=/run/homepage-server/homepage.sock"
                  ];
              }
              // lib.optionalAttrs cfg.socket {
                RuntimeDirectory = "homepage-server";
                RuntimeDirectoryMode = "0750";
                UMask = "0007";
                Group = config.services.nginx.group;
              };
          };
          services.nginx = {
            virtualHosts."${cfg.domain}" = {
              forceSSL = true;
              useACMEHost = cfg.acmeHost;
              extraConfig = ''
                add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
                add_header X-Content-Type-Options "nosniff" always;
                add_header X-Frame-Options "DENY" always;
                add_header Referrer-Policy "strict-origin-when-cross-origin" always;
                add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
              '';
              locations."/" = {
                proxyPass =
                  if (cfg.port != null)
                  then "http://127.0.0.1:${toString cfg.port}"
                  else "http://unix:/run/homepage-server/homepage.sock";
                extraConfig = ''
                  proxy_hide_header X-Content-Type-Options;
                  proxy_hide_header X-Frame-Options;
                  proxy_hide_header Referrer-Policy;
                  proxy_hide_header Permissions-Policy;
                  proxy_set_header Host $host;
                  proxy_set_header X-Real-IP $remote_addr;
                  proxy_http_version 1.1;
                  proxy_headers_hash_bucket_size 128;
                  proxy_set_header Upgrade $http_upgrade;
                  proxy_set_header Connection "Upgrade";
                  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
                  proxy_set_header X-Forwarded-Proto $scheme;
                '';
              };
            };
          };
        };
      };

    overlays.default = final: prev: {
      homepage-server = self.packages.${prev.stdenv.hostPlatform.system}.homepage-server;
    };
  };
}
